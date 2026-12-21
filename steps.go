package main

import (
	"archive/zip"
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

// Runner voert stappen uit en meldt wat er gebeurt.
type Runner struct {
	Log   func(string)           // een regel voor het logboek
	Toast func(string)           // stap "melding tonen"
	Step  func(i, n int, s Step) // begint aan stap i van n
}

var reVar = regexp.MustCompile(`%([A-Za-z0-9_()]+)%`)

// expand vult %APPDATA%, %DESKTOP% enz. in.
func expand(s string) string {
	s = reVar.ReplaceAllStringFunc(s, func(m string) string {
		k := strings.ToUpper(strings.Trim(m, "%"))
		if v := specialFolder(k); v != "" {
			return v
		}
		if v, ok := os.LookupEnv(k); ok {
			return v
		}
		for _, e := range os.Environ() { // Windows: hoofdletters maken niet uit
			if i := strings.IndexByte(e, '='); i > 0 && strings.EqualFold(e[:i], k) {
				return e[i+1:]
			}
		}
		return m
	})
	return filepath.Clean(strings.TrimSpace(s))
}

func appDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exe)
}

// Run voert alle stappen achter elkaar uit; stopt bij de eerste fout.
func (r *Runner) Run(steps []Step) error {
	for i, s := range steps {
		if r.Step != nil {
			r.Step(i, len(steps), s)
		}
		if err := r.one(s); err != nil {
			return fmt.Errorf("stap %d (%s): %w", i+1, stepName(s.Type), err)
		}
	}
	return nil
}

func stepName(t string) string {
	switch t {
	case "copy":
		return "bestand plaatsen"
	case "write":
		return "tekst in bestand"
	case "delete":
		return "verwijderen"
	case "mkdir":
		return "map maken"
	case "open":
		return "openen"
	case "run":
		return "commando"
	case "reg":
		return "register"
	case "kill":
		return "programma sluiten"
	case "download":
		return "downloaden"
	case "msg":
		return "melding"
	case "wait":
		return "wachten"
	case "rename":
		return "hernoemen"
	}
	return t
}

func (r *Runner) logf(f string, a ...any) {
	if r.Log != nil {
		r.Log(fmt.Sprintf(f, a...))
	}
}

func (r *Runner) one(s Step) error {
	switch s.Type {
	case "copy":
		return r.copyStep(s)
	case "write":
		p := expand(s.Path)
		if p == "." {
			return errors.New("geen bestand ingevuld")
		}
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			return err
		}
		text := s.Text
		if runtime.GOOS == "windows" && !strings.Contains(text, "\r\n") {
			text = strings.ReplaceAll(text, "\n", "\r\n")
		}
		flag := os.O_CREATE | os.O_WRONLY | os.O_TRUNC
		if s.Mode == "append" {
			flag = os.O_CREATE | os.O_WRONLY | os.O_APPEND
		}
		f, err := os.OpenFile(p, flag, 0o644)
		if err != nil {
			return err
		}
		_, err = f.WriteString(text)
		if cerr := f.Close(); err == nil {
			err = cerr
		}
		if err == nil {
			r.logf("✓ geschreven: %s", p)
		}
		return err
	case "delete":
		p := expand(s.Path)
		if why := unsafePath(p); why != "" {
			return errors.New(why)
		}
		if _, err := os.Lstat(p); errors.Is(err, os.ErrNotExist) {
			r.logf("  bestaat al niet: %s", p)
			return nil
		}
		if err := os.RemoveAll(p); err != nil {
			return err
		}
		r.logf("✓ verwijderd: %s", p)
		return nil
	case "mkdir":
		p := expand(s.Path)
		if err := os.MkdirAll(p, 0o755); err != nil {
			return err
		}
		r.logf("✓ map: %s", p)
		return nil
	case "rename":
		from, to := expand(s.Path), expand(s.Value)
		if why := unsafePath(from); why != "" {
			return errors.New(why)
		}
		if !filepath.IsAbs(s.Value) && !strings.ContainsAny(s.Value, `\/`) {
			to = filepath.Join(filepath.Dir(from), s.Value)
		}
		if err := os.Rename(from, to); err != nil {
			return err
		}
		r.logf("✓ hernoemd: %s -> %s", from, to)
		return nil
	case "open":
		target := strings.TrimSpace(s.Path)
		if !isURL(target) {
			target = expand(target)
		}
		r.logf("  openen: %s", target)
		return openTarget(target, s.Args)
	case "run":
		return r.runStep(s)
	case "reg":
		return regStep(s, r.logf)
	case "kill":
		return killProcess(s.Path, r.logf)
	case "download":
		return r.download(s)
	case "msg":
		if r.Toast != nil {
			r.Toast(s.Text)
		}
		return nil
	case "wait":
		d := time.Duration(s.Seconds * float64(time.Second))
		if d > 10*time.Minute {
			d = 10 * time.Minute
		}
		time.Sleep(d)
		return nil
	}
	return fmt.Errorf("onbekende stap %q", s.Type)
}

func isURL(s string) bool {
	l := strings.ToLower(s)
	return strings.HasPrefix(l, "http://") || strings.HasPrefix(l, "https://") || strings.HasPrefix(l, "steam://") ||
		strings.HasPrefix(l, "discord://") || strings.HasPrefix(l, "mailto:") || strings.HasPrefix(l, "ms-settings:")
}

// unsafePath: nooit hele schijven, Windows of de gebruikersmappen zelf weggooien.
func unsafePath(p string) string {
	if p == "" || p == "." || !filepath.IsAbs(p) {
		return "geen volledig pad ingevuld"
	}
	clean := strings.TrimRight(strings.ToLower(filepath.Clean(p)), `\/`)
	parts := strings.FieldsFunc(clean, func(c rune) bool { return c == '\\' || c == '/' })
	if len(parts) < 2 {
		return "een hele schijf verwijderen mag niet"
	}
	bad := []string{"WINDIR", "SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "PUBLIC"}
	for _, k := range bad {
		if v := os.Getenv(k); v != "" && strings.EqualFold(strings.TrimRight(filepath.Clean(v), `\/`), clean) {
			return "deze map is te belangrijk om te verwijderen"
		}
	}
	for _, k := range []string{"DESKTOP", "DOCUMENTS", "DOWNLOADS", "PICTURES", "MUSIC", "VIDEOS"} {
		if v := specialFolder(k); v != "" && strings.EqualFold(strings.TrimRight(filepath.Clean(v), `\/`), clean) {
			return "deze map is te belangrijk om te verwijderen"
		}
	}
	if home := os.Getenv("USERPROFILE"); home != "" && strings.EqualFold(filepath.Dir(clean), filepath.Dir(filepath.Clean(home))) {
		return "een gebruikersmap verwijderen mag niet"
	}
	if strings.HasPrefix(clean, strings.ToLower(os.Getenv("WINDIR"))+`\`) && os.Getenv("WINDIR") != "" {
		return "in de Windows-map wordt niks verwijderd"
	}
	return ""
}

func (r *Runner) copyStep(s Step) error {
	src, size, err := openStored(s.File)
	if err != nil {
		return fmt.Errorf("opgeslagen bestand niet gevonden (%v)", err)
	}
	defer src.Close()
	dir := expand(s.Path)
	if dir == "." {
		return errors.New("geen doelmap ingevuld")
	}
	name := strings.TrimSpace(s.Name)
	if name == "" {
		name = s.FileName
	}
	if s.Folder { // map: uitpakken in doelmap\naam
		dst := filepath.Join(dir, name)
		if s.Mode == "into" {
			dst = dir
		}
		tmp, err := os.CreateTemp("", "nova-*.zip")
		if err != nil {
			return err
		}
		defer os.Remove(tmp.Name())
		if _, err := io.Copy(tmp, src); err != nil {
			tmp.Close()
			return err
		}
		tmp.Close()
		n, err := unzip(tmp.Name(), dst, s.Keep)
		if err == nil {
			r.logf("✓ map geplaatst: %s (%d bestanden)", dst, n)
		}
		return err
	}
	dst := filepath.Join(dir, name)
	if s.Keep {
		if _, err := os.Stat(dst); err == nil {
			r.logf("  bestaat al, niet overschreven: %s", dst)
			return nil
		}
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	tmp := dst + ".nova-tmp"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = io.Copy(out, src)
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(tmp)
		return err
	}
	os.Remove(dst)
	if err := os.Rename(tmp, dst); err != nil {
		os.Remove(tmp)
		return err
	}
	r.logf("✓ geplaatst: %s (%s)", dst, human(size))
	return nil
}

func human(n int64) string {
	switch {
	case n >= 1<<30:
		return fmt.Sprintf("%.1f GB", float64(n)/(1<<30))
	case n >= 1<<20:
		return fmt.Sprintf("%.1f MB", float64(n)/(1<<20))
	case n >= 1<<10:
		return fmt.Sprintf("%d KB", n/(1<<10))
	}
	return fmt.Sprintf("%d bytes", n)
}

func unzip(zipPath, dst string, keep bool) (int, error) {
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return 0, err
	}
	defer zr.Close()
	n := 0
	root := filepath.Clean(dst) + string(os.PathSeparator)
	for _, f := range zr.File {
		p := filepath.Join(dst, filepath.FromSlash(f.Name))
		if !strings.HasPrefix(p, root) && filepath.Clean(p) != filepath.Clean(dst) {
			continue // geen paden buiten de doelmap
		}
		if f.FileInfo().IsDir() {
			os.MkdirAll(p, 0o755)
			continue
		}
		if keep {
			if _, err := os.Stat(p); err == nil {
				continue
			}
		}
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			return n, err
		}
		rc, err := f.Open()
		if err != nil {
			return n, err
		}
		out, err := os.Create(p)
		if err != nil {
			rc.Close()
			return n, err
		}
		_, err = io.Copy(out, rc)
		out.Close()
		rc.Close()
		if err != nil {
			return n, err
		}
		os.Chtimes(p, f.Modified, f.Modified)
		n++
	}
	return n, nil
}

// zipDir pakt een map in (voor "map plaatsen").
func zipDir(dir string, w io.Writer) error {
	zw := zip.NewWriter(w)
	err := filepath.Walk(dir, func(p string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(dir, p)
		if rel == "." {
			return nil
		}
		name := filepath.ToSlash(rel)
		if info.IsDir() {
			_, err := zw.Create(name + "/")
			return err
		}
		h, _ := zip.FileInfoHeader(info)
		h.Name = name
		h.Method = zip.Deflate
		fw, err := zw.CreateHeader(h)
		if err != nil {
			return err
		}
		f, err := os.Open(p)
		if err != nil {
			return err
		}
		defer f.Close()
		_, err = io.Copy(fw, f)
		return err
	})
	if err != nil {
		zw.Close()
		return err
	}
	return zw.Close()
}

func (r *Runner) runStep(s Step) error {
	text := strings.TrimSpace(s.Text)
	if text == "" {
		return errors.New("geen commando ingevuld")
	}
	var cmd *exec.Cmd
	if s.Shell == "powershell" {
		// als bestandje (niet -EncodedCommand: dat ziet Defender als verdacht)
		h := sha256.Sum256([]byte(text))
		ps := filepath.Join(os.TempDir(), "nova-"+hex.EncodeToString(h[:6])+".ps1")
		if err := os.WriteFile(ps, append([]byte{0xEF, 0xBB, 0xBF}, []byte(text)...), 0o644); err != nil {
			return err
		}
		defer os.Remove(ps)
		cmd = exec.Command("powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps)
	} else {
		cmd = shellCmd(text)
	}
	if s.Path != "" {
		cmd.Dir = expand(s.Path)
	}
	if s.NoWait {
		if !s.Hidden {
			showWindow(cmd)
		} else {
			hideWindow(cmd)
		}
		if err := cmd.Start(); err != nil {
			return err
		}
		r.logf("  gestart (niet gewacht)")
		go cmd.Wait()
		return nil
	}
	hideWindow(cmd)
	pr, pw := io.Pipe()
	cmd.Stdout, cmd.Stderr = pw, pw
	if err := cmd.Start(); err != nil {
		return err
	}
	done := make(chan struct{})
	go func() {
		sc := bufio.NewScanner(pr)
		sc.Buffer(make([]byte, 64*1024), 1024*1024)
		for sc.Scan() {
			if l := strings.TrimRight(sc.Text(), "\r "); l != "" {
				r.logf("  %s", l)
			}
		}
		close(done)
	}()
	err := cmd.Wait()
	pw.Close()
	<-done
	if err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			return fmt.Errorf("commando stopte met code %d", ee.ExitCode())
		}
		return err
	}
	r.logf("✓ commando klaar")
	return nil
}

func (r *Runner) download(s Step) error {
	url := strings.TrimSpace(s.Value)
	if !strings.HasPrefix(url, "http://") && !strings.HasPrefix(url, "https://") {
		return errors.New("geen geldige link")
	}
	dir := expand(s.Path)
	name := strings.TrimSpace(s.Name)
	if name == "" {
		name = filepath.Base(strings.Split(url, "?")[0])
	}
	if dir == "." || name == "" || name == "/" {
		return errors.New("geen doelmap of naam")
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	cl := &http.Client{Timeout: 30 * time.Minute}
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
	resp, err := cl.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("server gaf %s", resp.Status)
	}
	dst := filepath.Join(dir, name)
	tmp := dst + ".nova-tmp"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	n, err := io.Copy(out, resp.Body)
	out.Close()
	if err != nil {
		os.Remove(tmp)
		return err
	}
	os.Remove(dst)
	if err := os.Rename(tmp, dst); err != nil {
		return err
	}
	r.logf("✓ gedownload: %s (%s)", dst, human(n))
	return nil
}

// checkState: staat een schakelaar aan?
func checkState(c *Check) (bool, bool) {
	if c == nil || c.Type == "" || c.Type == "none" {
		return false, false
	}
	switch c.Type {
	case "file":
		_, err := os.Stat(expand(c.Path))
		return err == nil, true
	case "nofile":
		_, err := os.Stat(expand(c.Path))
		return err != nil, true
	case "reg":
		v, ok := regRead(c.Path, c.Name)
		if !ok {
			return false, true
		}
		if c.Value == "" {
			return true, true
		}
		return strings.EqualFold(strings.TrimSpace(v), strings.TrimSpace(c.Value)), true
	case "process":
		return processRunning(c.Path), true
	}
	return false, false
}
