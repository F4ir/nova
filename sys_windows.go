//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func hideWindow(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
}

func showWindow(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x00000010} // CREATE_NEW_CONSOLE
}

func shellCmd(text string) *exec.Cmd {
	cmd := exec.Command("cmd.exe")
	// cmd.exe leest de regel zelf; zo blijven aanhalingstekens kloppen
	cmd.SysProcAttr = &syscall.SysProcAttr{CmdLine: `cmd.exe /d /s /c "` + text + `"`}
	return cmd
}

func isAdmin() bool { return windows.GetCurrentProcessToken().IsElevated() }

var knownFolders = map[string]*windows.KNOWNFOLDERID{
	"DESKTOP":   windows.FOLDERID_Desktop,
	"DOCUMENTS": windows.FOLDERID_Documents,
	"DOWNLOADS": windows.FOLDERID_Downloads,
	"PICTURES":  windows.FOLDERID_Pictures,
	"MUSIC":     windows.FOLDERID_Music,
	"VIDEOS":    windows.FOLDERID_Videos,
	"STARTMENU": windows.FOLDERID_Programs,
	"STARTUP":   windows.FOLDERID_Startup,
}

func specialFolder(k string) string {
	if k == "APPDIR" {
		return appDir()
	}
	if id, ok := knownFolders[k]; ok {
		if p, err := windows.KnownFolderPath(id, 0); err == nil {
			return p
		}
	}
	return ""
}

func openTarget(target, args string) error {
	verb, _ := windows.UTF16PtrFromString("open")
	file, _ := windows.UTF16PtrFromString(target)
	var par *uint16
	if args != "" {
		par, _ = windows.UTF16PtrFromString(args)
	}
	return windows.ShellExecute(0, verb, file, par, nil, windows.SW_SHOWNORMAL)
}

func rootKey(path string) (registry.Key, string, error) {
	path = strings.Trim(strings.ReplaceAll(path, "/", `\`), `\ `)
	path = strings.TrimPrefix(path, `Computer\`)
	i := strings.IndexByte(path, '\\')
	head, rest := path, ""
	if i >= 0 {
		head, rest = path[:i], path[i+1:]
	}
	switch strings.ToUpper(head) {
	case "HKCU", "HKEY_CURRENT_USER":
		return registry.CURRENT_USER, rest, nil
	case "HKLM", "HKEY_LOCAL_MACHINE":
		return registry.LOCAL_MACHINE, rest, nil
	case "HKCR", "HKEY_CLASSES_ROOT":
		return registry.CLASSES_ROOT, rest, nil
	case "HKU", "HKEY_USERS":
		return registry.USERS, rest, nil
	}
	return 0, "", fmt.Errorf("sleutel moet beginnen met HKCU of HKLM")
}

func regStep(s Step, logf func(string, ...any)) error {
	root, sub, err := rootKey(s.Path)
	if err != nil {
		return err
	}
	switch s.Mode {
	case "delkey":
		if err := registry.DeleteKey(root, sub); err != nil && !errors.Is(err, registry.ErrNotExist) {
			return err
		}
		logf("✓ sleutel weg: %s", s.Path)
		return nil
	case "delete":
		k, err := registry.OpenKey(root, sub, registry.SET_VALUE)
		if errors.Is(err, registry.ErrNotExist) {
			return nil
		}
		if err != nil {
			return err
		}
		defer k.Close()
		if err := k.DeleteValue(s.Name); err != nil && !errors.Is(err, registry.ErrNotExist) {
			return err
		}
		logf("✓ waarde weg: %s\\%s", s.Path, s.Name)
		return nil
	}
	k, _, err := registry.CreateKey(root, sub, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	switch s.Mode {
	case "dword":
		n, err := strconv.ParseUint(strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s.Value)), "0x"), base(s.Value), 32)
		if err != nil {
			return fmt.Errorf("%q is geen getal", s.Value)
		}
		err = k.SetDWordValue(s.Name, uint32(n))
		if err != nil {
			return err
		}
	case "qword":
		n, err := strconv.ParseUint(strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s.Value)), "0x"), base(s.Value), 64)
		if err != nil {
			return fmt.Errorf("%q is geen getal", s.Value)
		}
		if err := k.SetQWordValue(s.Name, n); err != nil {
			return err
		}
	case "expand":
		if err := k.SetExpandStringValue(s.Name, s.Value); err != nil {
			return err
		}
	default:
		if err := k.SetStringValue(s.Name, s.Value); err != nil {
			return err
		}
	}
	logf("✓ register: %s\\%s = %s", s.Path, s.Name, s.Value)
	return nil
}

func base(v string) int {
	if strings.HasPrefix(strings.ToLower(strings.TrimSpace(v)), "0x") {
		return 16
	}
	return 10
}

func regRead(path, name string) (string, bool) {
	root, sub, err := rootKey(path)
	if err != nil {
		return "", false
	}
	k, err := registry.OpenKey(root, sub, registry.QUERY_VALUE)
	if err != nil {
		return "", false
	}
	defer k.Close()
	if s, _, err := k.GetStringValue(name); err == nil {
		return s, true
	}
	if n, _, err := k.GetIntegerValue(name); err == nil {
		return strconv.FormatUint(n, 10), true
	}
	return "", false
}

func exeName(n string) string {
	n = strings.TrimSpace(n)
	if !strings.HasSuffix(strings.ToLower(n), ".exe") {
		n += ".exe"
	}
	return n
}

func processRunning(name string) bool {
	snap, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return false
	}
	defer windows.CloseHandle(snap)
	var e windows.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	want := exeName(name)
	for err = windows.Process32First(snap, &e); err == nil; err = windows.Process32Next(snap, &e) {
		if strings.EqualFold(windows.UTF16ToString(e.ExeFile[:]), want) {
			return true
		}
	}
	return false
}

func killProcess(name string, logf func(string, ...any)) error {
	if strings.TrimSpace(name) == "" {
		return errors.New("geen programma ingevuld")
	}
	if !processRunning(name) {
		logf("  %s draaide niet", exeName(name))
		return nil
	}
	cmd := exec.Command("taskkill", "/IM", exeName(name), "/F", "/T")
	hideWindow(cmd)
	out, err := cmd.CombinedOutput()
	if err != nil && processRunning(name) {
		return fmt.Errorf("sluiten lukte niet: %s", strings.TrimSpace(string(out)))
	}
	logf("✓ gesloten: %s", exeName(name))
	return nil
}

// shellExecInfo = SHELLEXECUTEINFOW.
type shellExecInfo struct {
	Size       uint32
	Mask       uint32
	Hwnd       windows.Handle
	Verb       *uint16
	File       *uint16
	Parameters *uint16
	Directory  *uint16
	Show       int32
	InstApp    windows.Handle
	IDList     uintptr
	Class      *uint16
	KeyClass   windows.Handle
	HotKey     uint32
	IconOrMon  windows.Handle
	Process    windows.Handle
}

var procShellExecEx = windows.NewLazySystemDLL("shell32.dll").NewProc("ShellExecuteExW")

// runSelfElevated start deze exe opnieuw als beheerder met args en wacht tot hij klaar is.
func runSelfElevated(args string, tick func()) (int, error) {
	exe, err := os.Executable()
	if err != nil {
		return -1, err
	}
	verb, _ := windows.UTF16PtrFromString("runas")
	file, _ := windows.UTF16PtrFromString(exe)
	par, _ := windows.UTF16PtrFromString(args)
	info := &shellExecInfo{Mask: 0x40 | 0x400, Verb: verb, File: file, Parameters: par, Show: windows.SW_HIDE}
	info.Size = uint32(unsafe.Sizeof(*info))
	if r, _, err := procShellExecEx.Call(uintptr(unsafe.Pointer(info))); r == 0 {
		if errors.Is(err, windows.ERROR_CANCELLED) {
			return -1, errors.New("geen toestemming als beheerder")
		}
		return -1, err
	}
	defer windows.CloseHandle(info.Process)
	for {
		ev, _ := windows.WaitForSingleObject(info.Process, 250)
		if tick != nil {
			tick()
		}
		if ev == windows.WAIT_OBJECT_0 {
			break
		}
	}
	var code uint32
	windows.GetExitCodeProcess(info.Process, &code)
	return int(int32(code)), nil
}

func userName() string {
	if u := os.Getenv("USERNAME"); u != "" {
		return u
	}
	return "?"
}

func pcName() string { n, _ := os.Hostname(); return n }

func relaunchAdmin() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	verb, _ := windows.UTF16PtrFromString("runas")
	file, _ := windows.UTF16PtrFromString(exe)
	args, _ := windows.UTF16PtrFromString("--no-intro")
	return windows.ShellExecute(0, verb, file, args, nil, windows.SW_NORMAL)
}
