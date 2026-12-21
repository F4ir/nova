//go:build !windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

// Alleen om op Linux te kunnen testen; de echte app draait op Windows.
func hideWindow(cmd *exec.Cmd)             {}
func showWindow(cmd *exec.Cmd)             {}
func shellCmd(text string) *exec.Cmd       { return exec.Command("sh", "-c", text) }
func isAdmin() bool                        { return false }
func openTarget(target, args string) error { fmt.Println("open", target, args); return nil }
func regStep(s Step, logf func(string, ...any)) error {
	return errors.New("register bestaat alleen op Windows")
}
func regRead(path, name string) (string, bool)                 { return "", false }
func processRunning(name string) bool                          { return false }
func killProcess(name string, logf func(string, ...any)) error { return nil }
func runSelfElevated(args string, tick func()) (int, error) {
	return -1, errors.New("alleen op Windows")
}
func userName() string { return os.Getenv("USER") }
func pcName() string   { n, _ := os.Hostname(); return n }

func specialFolder(k string) string {
	home, _ := os.UserHomeDir()
	switch k {
	case "APPDIR":
		return appDir()
	case "DESKTOP":
		return filepath.Join(home, "Desktop")
	case "DOCUMENTS":
		return filepath.Join(home, "Documents")
	case "DOWNLOADS":
		return filepath.Join(home, "Downloads")
	}
	return ""
}

func relaunchAdmin() error { return errors.New("niet beschikbaar op dit platform") }
