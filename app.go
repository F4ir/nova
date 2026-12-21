package main

import (
	"archive/zip"
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	wr "github.com/wailsapp/wails/v2/pkg/runtime"
)

const engineVersion = "1.0"

type App struct {
	ctx context.Context
	mu  sync.Mutex
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	go cleanOldFiles()
}

func (a *App) emit(name string, data any) {
	if a.ctx != nil {
		wr.EventsEmit(a.ctx, name, data)
	}
}

type Info struct {
	Locked  bool
	Admin   bool
	User    string
	PC      string
	Version string
	DataDir string
	Vars    map[string]string
}

func (a *App) Info() Info {
	vars := map[string]string{}
	for _, k := range []string{"DESKTOP", "DOCUMENTS", "DOWNLOADS", "APPDATA", "LOCALAPPDATA", "TEMP", "USERPROFILE", "PROGRAMFILES", "APPDIR"} {
		vars[k] = expand("%" + k + "%")
	}
	return Info{Locked: locked(), Admin: isAdmin(), User: userName(), PC: pcName(), Version: engineVersion, DataDir: dataDir(), Vars: vars}
}

func (a *App) Project() (Project, error) { return loadProject() }

func (a *App) SaveProject(p Project) error { return saveProject(p) }

// ---------- bestanden ----------

type Stored struct {
	ID     string
	Name   string
	Size   int64
	Folder bool
}

// StoreFile laat een bestand (of map) kiezen en bewaart een kopie in het project.
func (a *App) StoreFile(folder bool) (*Stored, error) {
	if locked() {
		return nil, errors.New("vastgezet")
	}
	var src string
	var err error
	if folder {
		src, err = wr.OpenDirectoryDialog(a.ctx, wr.OpenDialogOptions{Title: "Kies de map die geplaatst moet worden"})
	} else {
		src, err = wr.OpenFileDialog(a.ctx, wr.OpenDialogOptions{Title: "Kies het bestand dat geplaatst moet worden"})
	}
	if err != nil || src == "" {
		return nil, err
	}
	return storePath(src, folder)
}

func storePath(src string, folder bool) (*Stored, error) {
	tmp, err := os.CreateTemp(filesDir(), "in-*")
	if err != nil {
		return nil, err
	}
	defer os.Remove(tmp.Name())
	h := sha256.New()
	w := io.MultiWriter(tmp, h)
	if folder {
		err = zipDir(src, w)
	} else {
		var f *os.File
		f, err = os.Open(src)
		if err == nil {
			_, err = io.Copy(w, f)
			f.Close()
		}
	}
	if cerr := tmp.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return nil, err
	}
	id := hex.EncodeToString(h.Sum(nil))[:24]
	dst := filepath.Join(filesDir(), id)
	if _, err := os.Stat(dst); err != nil {
		if err := os.Rename(tmp.Name(), dst); err != nil {
			return nil, err
		}
	}
	st, _ := os.Stat(dst)
	return &Stored{ID: id, Name: filepath.Base(src), Size: st.Size(), Folder: folder}, nil
}

// FileSize: bestaat het opgeslagen bestand nog, en hoe groot is het.
func (a *App) FileSize(id string) int64 {
	f, n, err := openStored(id)
	if err != nil {
		return -1
	}
	f.Close()
	return n
}

// PickFolder: doelmap kiezen; bekende mappen worden %APPDATA% enz. zodat het op elke pc werkt.
func (a *App) PickFolder() (string, error) {
	p, err := wr.OpenDirectoryDialog(a.ctx, wr.OpenDialogOptions{Title: "Kies de map"})
	if err != nil || p == "" {
		return "", err
	}
	return tokenize(p), nil
}

// PickAnyFile: een bestaand bestand op deze pc kiezen (voor openen, verwijderen, controleren).
func (a *App) PickAnyFile() (string, error) {
	p, err := wr.OpenFileDialog(a.ctx, wr.OpenDialogOptions{Title: "Kies een bestand"})
	if err != nil || p == "" {
		return "", err
	}
	return tokenize(p), nil
}

func tokenize(p string) string {
	type kv struct{ k, v string }
	var list []kv
	for _, k := range []string{"DESKTOP", "DOCUMENTS", "DOWNLOADS", "LOCALAPPDATA", "APPDATA", "PROGRAMFILES(X86)", "PROGRAMFILES", "PROGRAMDATA", "USERPROFILE"} {
		v := expand("%" + k + "%")
		if v != "" && v != "." && !strings.Contains(v, "%") {
			list = append(list, kv{k, v})
		}
	}
	sort.SliceStable(list, func(i, j int) bool { return len(list[i].v) > len(list[j].v) })
	for _, x := range list {
		if strings.EqualFold(p, x.v) {
			return "%" + x.k + "%"
		}
		if len(p) > len(x.v) && strings.EqualFold(p[:len(x.v)], x.v) && (p[len(x.v)] == '\\' || p[len(x.v)] == '/') {
			return "%" + x.k + "%" + p[len(x.v):]
		}
	}
	return p
}

// Expand laat in de editor zien waar een pad op deze pc naartoe gaat.
func (a *App) Expand(p string) string {
	if strings.TrimSpace(p) == "" {
		return ""
	}
	return expand(p)
}

// ---------- uitvoeren ----------

func (a *App) find(tabID, itemID string) (*Item, error) {
	p, err := loadProject()
	if err != nil {
		return nil, err
	}
	for _, t := range p.Tabs {
		if t.ID != tabID {
			continue
		}
		for i := range t.Items {
			if t.Items[i].ID == itemID {
				it := t.Items[i]
				return &it, nil
			}
		}
	}
	return nil, errors.New("knop niet gevonden")
}

type RunEvent struct {
	ID    string `json:"id"`
	I     int    `json:"i"`
	N     int    `json:"n"`
	Label string `json:"label"`
}

// RunItem voert een knop uit (which = "" of "on"), of zet een schakelaar uit (which = "off").
// Geeft "" terug als alles gelukt is, anders de fout.
func (a *App) RunItem(tabID, itemID, which string) string {
	it, err := a.find(tabID, itemID)
	if err != nil {
		return err.Error()
	}
	steps := it.Steps
	if which == "off" {
		steps = it.Off
	}
	a.emit("log", "» "+it.Title)
	res := a.runSteps(itemID, steps, it.Admin)
	if res == "" && it.Kind == "toggle" && (it.Check == nil || it.Check.Type == "" || it.Check.Type == "none") {
		setState(itemID, which != "off")
	}
	return res
}

// TestSteps: in de editor proberen zonder op te slaan.
func (a *App) TestSteps(title string, steps []Step, admin bool) string {
	if locked() {
		return "vastgezet"
	}
	a.emit("log", "» Test: "+title)
	return a.runSteps("test", steps, admin)
}

func (a *App) runSteps(id string, steps []Step, admin bool) string {
	if len(steps) == 0 {
		return "er staan nog geen stappen in"
	}
	if admin && !isAdmin() {
		return a.runElevated(id, steps)
	}
	r := &Runner{
		Log:   func(s string) { a.emit("log", s) },
		Toast: func(s string) { a.emit("toast", s) },
		Step: func(i, n int, s Step) {
			a.emit("run", RunEvent{id, i, n, stepName(s.Type)})
		},
	}
	if err := r.Run(steps); err != nil {
		a.emit("log", "✗ "+err.Error())
		return err.Error()
	}
	a.emit("log", "✓ klaar")
	return ""
}

// runElevated: zelfde stappen, maar in een kopie van deze exe die als beheerder draait.
func (a *App) runElevated(id string, steps []Step) string {
	in, err := os.CreateTemp("", "nova-in-*.json")
	if err != nil {
		return err.Error()
	}
	defer os.Remove(in.Name())
	json.NewEncoder(in).Encode(steps)
	in.Close()
	outPath := strings.TrimSuffix(in.Name(), ".json") + ".log"
	os.WriteFile(outPath, nil, 0o644)
	defer os.Remove(outPath)

	var off int64
	var last string
	read := func() {
		f, err := os.Open(outPath)
		if err != nil {
			return
		}
		defer f.Close()
		f.Seek(off, 0)
		b, _ := io.ReadAll(f)
		i := strings.LastIndexByte(string(b), '\n')
		if i < 0 {
			return
		}
		off += int64(i + 1)
		sc := bufio.NewScanner(strings.NewReader(string(b[:i+1])))
		for sc.Scan() {
			l := sc.Text()
			switch {
			case strings.HasPrefix(l, "STEP "):
				var e RunEvent
				json.Unmarshal([]byte(l[5:]), &e)
				e.ID = id
				a.emit("run", e)
			case strings.HasPrefix(l, "TOAST "):
				a.emit("toast", l[6:])
			case strings.HasPrefix(l, "ERR "):
				last = l[4:]
				a.emit("log", "✗ "+last)
			default:
				a.emit("log", l)
			}
		}
	}
	a.emit("log", "  als beheerder...")
	code, err := runSelfElevated(fmt.Sprintf(`--run-steps "%s" "%s"`, in.Name(), outPath), read)
	read()
	if err != nil {
		a.emit("log", "✗ "+err.Error())
		return err.Error()
	}
	if code != 0 {
		if last == "" {
			last = fmt.Sprintf("mislukt (code %d)", code)
		}
		return last
	}
	a.emit("log", "✓ klaar")
	return ""
}

// childRun draait in de beheerder-kopie: stappen uit in, uitvoer naar out.
func childRun(in, out string) int {
	f, err := os.OpenFile(out, os.O_WRONLY|os.O_APPEND|os.O_CREATE, 0o644)
	if err != nil {
		return 3
	}
	defer f.Close()
	var mu sync.Mutex
	put := func(s string) {
		mu.Lock()
		f.WriteString(strings.ReplaceAll(s, "\n", " ") + "\n")
		mu.Unlock()
	}
	var steps []Step
	b, err := os.ReadFile(in)
	if err == nil {
		err = json.Unmarshal(b, &steps)
	}
	if err != nil {
		put("ERR " + err.Error())
		return 2
	}
	r := &Runner{
		Log:   put,
		Toast: func(s string) { put("TOAST " + s) },
		Step: func(i, n int, s Step) {
			b, _ := json.Marshal(RunEvent{I: i, N: n, Label: stepName(s.Type)})
			put("STEP " + string(b))
		},
	}
	if err := r.Run(steps); err != nil {
		put("ERR " + err.Error())
		return 1
	}
	return 0
}

// ---------- schakelaars ----------

func statePath() string { return filepath.Join(dataDir(), "state.json") }

var stateMu sync.Mutex

func readState() map[string]bool {
	m := map[string]bool{}
	b, _ := os.ReadFile(statePath())
	json.Unmarshal(b, &m)
	return m
}

func setState(id string, on bool) {
	stateMu.Lock()
	defer stateMu.Unlock()
	m := readState()
	m[id] = on
	b, _ := json.Marshal(m)
	os.WriteFile(statePath(), b, 0o644)
}

// States: aan/uit van alle schakelaars.
func (a *App) States() map[string]bool {
	p, err := loadProject()
	if err != nil {
		return nil
	}
	saved := readState()
	out := map[string]bool{}
	for _, t := range p.Tabs {
		for _, it := range t.Items {
			if it.Kind != "toggle" {
				continue
			}
			if on, ok := checkState(it.Check); ok {
				out[it.ID] = on
			} else {
				out[it.ID] = saved[it.ID]
			}
		}
	}
	return out
}

// CheckOne: toestand van één schakelaar volgens een (nog niet opgeslagen) controle.
func (a *App) CheckOne(c *Check) map[string]bool {
	on, ok := checkState(c)
	return map[string]bool{"on": on, "ok": ok}
}

// ---------- project bewaren / delen ----------

func (a *App) OpenDataDir() { openTarget(dataDir(), "") }

// ExportProject: alles in één .nova-bestand (zip met project.json en files/).
func (a *App) ExportProject() (string, error) {
	p, err := loadProject()
	if err != nil {
		return "", err
	}
	name := strings.TrimSpace(p.Name)
	if name == "" {
		name = "project"
	}
	dst, err := wr.SaveFileDialog(a.ctx, wr.SaveDialogOptions{
		Title: "Project bewaren", DefaultFilename: name + "-" + time.Now().Format("2006-01-02") + ".nova",
		Filters: []wr.FileFilter{{DisplayName: "Nova-project (*.nova)", Pattern: "*.nova"}},
	})
	if err != nil || dst == "" {
		return "", err
	}
	f, err := os.Create(dst)
	if err != nil {
		return "", err
	}
	defer f.Close()
	zw := zip.NewWriter(f)
	w, _ := zw.Create("project.json")
	json.NewEncoder(w).Encode(p)
	for id := range usedFiles(p) {
		src, _, err := openStored(id)
		if err != nil {
			continue
		}
		fw, _ := zw.Create("files/" + id)
		io.Copy(fw, src)
		src.Close()
	}
	return dst, zw.Close()
}

// ImportProject: een .nova-bestand terugzetten (vervangt het huidige project).
func (a *App) ImportProject() (*Project, error) {
	if locked() {
		return nil, errors.New("vastgezet")
	}
	src, err := wr.OpenFileDialog(a.ctx, wr.OpenDialogOptions{Title: "Project openen",
		Filters: []wr.FileFilter{{DisplayName: "Nova-project (*.nova)", Pattern: "*.nova"}}})
	if err != nil || src == "" {
		return nil, err
	}
	zr, err := zip.OpenReader(src)
	if err != nil {
		return nil, err
	}
	defer zr.Close()
	var p Project
	found := false
	for _, f := range zr.File {
		rc, err := f.Open()
		if err != nil {
			continue
		}
		if f.Name == "project.json" {
			err = json.NewDecoder(rc).Decode(&p)
			found = err == nil
		} else if strings.HasPrefix(f.Name, "files/") && filepath.Base(f.Name) == strings.TrimPrefix(f.Name, "files/") {
			out, err := os.Create(filepath.Join(filesDir(), filepath.Base(f.Name)))
			if err == nil {
				io.Copy(out, rc)
				out.Close()
			}
		}
		rc.Close()
	}
	if !found {
		return nil, errors.New("dit is geen geldig project")
	}
	if err := saveProject(p); err != nil {
		return nil, err
	}
	return &p, nil
}

func usedFiles(p Project) map[string]bool {
	m := map[string]bool{}
	for _, t := range p.Tabs {
		for _, it := range t.Items {
			for _, s := range append(append([]Step{}, it.Steps...), it.Off...) {
				if s.File != "" {
					m[s.File] = true
				}
			}
		}
	}
	return m
}

// cleanOldFiles: opgeslagen bestanden die al een week nergens meer gebruikt worden, weg.
func cleanOldFiles() {
	if locked() {
		return
	}
	p, err := loadProject()
	if err != nil {
		return
	}
	used := usedFiles(p)
	ents, _ := os.ReadDir(filesDir())
	for _, e := range ents {
		info, err := e.Info()
		if err != nil || used[e.Name()] {
			continue
		}
		if time.Since(info.ModTime()) > 7*24*time.Hour || strings.HasPrefix(e.Name(), "in-") && time.Since(info.ModTime()) > time.Hour {
			os.Remove(filepath.Join(filesDir(), e.Name()))
		}
	}
}

func hasArg(s string) bool {
	for _, a := range os.Args[1:] {
		if a == s {
			return true
		}
	}
	return false
}

func (a *App) NoIntro() bool { return hasArg("--no-intro") }

// RunAsAdmin start Nova opnieuw als administrator en sluit deze.
func (a *App) RunAsAdmin() error {
	if err := relaunchAdmin(); err != nil {
		return err
	}
	wr.Quit(a.ctx)
	return nil
}
