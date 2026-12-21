package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSteps(t *testing.T) {
	tmp := t.TempDir()
	os.Setenv("XDG_CONFIG_HOME", filepath.Join(tmp, "cfg"))
	os.Setenv("TESTDIR", tmp)
	// bestand bewaren en plaatsen
	src := filepath.Join(tmp, "options.txt")
	os.WriteFile(src, []byte("fov:90\n"), 0o644)
	st, err := storePath(src, false)
	if err != nil {
		t.Fatal(err)
	}
	// map bewaren en plaatsen
	md := filepath.Join(tmp, "mods")
	os.MkdirAll(filepath.Join(md, "sub"), 0o755)
	os.WriteFile(filepath.Join(md, "a.jar"), []byte("A"), 0o644)
	os.WriteFile(filepath.Join(md, "sub", "b.txt"), []byte("B"), 0o644)
	sd, err := storePath(md, true)
	if err != nil {
		t.Fatal(err)
	}
	var logs []string
	r := &Runner{Log: func(s string) { logs = append(logs, s) }}
	err = r.Run([]Step{
		{Type: "copy", File: st.ID, FileName: st.Name, Path: "%TESTDIR%/doel"},
		{Type: "copy", File: st.ID, FileName: st.Name, Path: "%TESTDIR%/doel", Name: "ander.txt"},
		{Type: "copy", File: sd.ID, FileName: sd.Name, Folder: true, Path: "%TESTDIR%/doel"},
		{Type: "copy", File: sd.ID, FileName: sd.Name, Folder: true, Path: "%TESTDIR%/los", Mode: "into"},
		{Type: "write", Path: "%TESTDIR%/doel/w.txt", Text: "hoi"},
		{Type: "write", Path: "%TESTDIR%/doel/w.txt", Text: " daar", Mode: "append"},
		{Type: "mkdir", Path: "%TESTDIR%/leeg/x"},
		{Type: "rename", Path: "%TESTDIR%/leeg/x", Value: "y"},
		{Type: "delete", Path: "%TESTDIR%/doel/ander.txt"},
		{Type: "run", Text: "echo hallo"},
		{Type: "wait", Seconds: 0.1},
	})
	if err != nil {
		t.Fatal(err, logs)
	}
	must := map[string]string{"doel/options.txt": "fov:90\n", "doel/mods/a.jar": "A", "doel/mods/sub/b.txt": "B", "los/a.jar": "A", "doel/w.txt": "hoi daar"}
	for p, want := range must {
		b, err := os.ReadFile(filepath.Join(tmp, p))
		if err != nil || string(b) != want {
			t.Errorf("%s: %q %v", p, b, err)
		}
	}
	if _, err := os.Stat(filepath.Join(tmp, "doel/ander.txt")); err == nil {
		t.Error("ander.txt niet verwijderd")
	}
	if _, err := os.Stat(filepath.Join(tmp, "leeg/y")); err != nil {
		t.Error("hernoemen mislukt")
	}
	// niet overschrijven
	os.WriteFile(filepath.Join(tmp, "doel/options.txt"), []byte("eigen"), 0o644)
	r.Run([]Step{{Type: "copy", File: st.ID, FileName: st.Name, Path: "%TESTDIR%/doel", Keep: true}})
	if b, _ := os.ReadFile(filepath.Join(tmp, "doel/options.txt")); string(b) != "eigen" {
		t.Error("keep overschreef toch")
	}
	// fouten
	if err := r.Run([]Step{{Type: "run", Text: "exit 3"}}); err == nil {
		t.Error("exit 3 moest fout geven")
	}
	for _, p := range []string{"/", "relatief/pad", "%USERPROFILE%"} {
		if unsafePath(expand(p)) == "" && p != "%USERPROFILE%" {
			t.Errorf("%s had geweigerd moeten worden", p)
		}
	}
	t.Log(logs)
}
