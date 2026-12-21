<p align="center">
  <img src="docs/icon.png" width="96" alt="nova">
</p>

<h1 align="center">nova</h1>

<p align="center">Activate Windows, Office, WinRAR and set up VMware.<br>One click, no accounts, no subscriptions.</p>

<p align="center">
  <a href="../../releases/latest"><b>Download</b></a> ·
  <a href="#command">Command</a> ·
  <a href="#screenshots">Screenshots</a>
</p>

---

Setting up a fresh Windows install means visiting a dozen shady sites for license keys, activation scripts and installers. nova puts all of that in one clean app. No installer, no account, no background service. Download it, run what you need, close it when you're done.

![Overview](docs/screenshots/overview.png)

## What it does

**Windows activation**
- HWID activation: permanent digital license tied to your hardware. Survives reinstalls.
- KMS38: for Windows Server editions, active until 2038.

**Office**
- Activate Office with Ohook (permanent, keeps working after updates).
- Install Office 365, 2024 LTSC or 2021 LTSC if you don't have it yet.

**WinRAR**
- Places a license file so WinRAR stops asking you to buy it.

**VMware**
- Copy a random license key for VMware Workstation Pro 17 to your clipboard.
- Download and run the official installer.

**And**
- Works without admin, but asks for it when an action needs it.
- Checks for updates against this repository.
- English, Dutch, German, French and Spanish.
- Background themes: twilight, code rain, waves or still.

## Screenshots

| | |
|---|---|
| ![Windows](docs/screenshots/windows.png) | ![Office](docs/screenshots/office.png) |
| ![WinRAR](docs/screenshots/winrar.png) | ![VMware](docs/screenshots/vmware.png) |
| ![Settings](docs/screenshots/settings.png) | |

## Download

Grab `NovaApp.exe` from the [latest release](../../releases/latest) and run it. That's it.

**Windows says "Windows protected your PC".** nova isn't code-signed (certificates cost money), so SmartScreen doesn't know it yet. Click *More info > Run anyway*. If you'd rather not trust a random exe, all the code is right here in this repository.

Requirements: Windows 10 or 11 (64-bit). nova needs WebView2; if it's missing, Windows should already have it.

Some things need admin rights (Windows activation, Office activation, WinRAR license). nova asks Windows for permission when it needs it, or you can restart it as admin from Settings.

## Command

Don't want to download anything? Run this in PowerShell:

```powershell
irm nova.f4ir.nl | iex
```

This opens a lightweight PowerShell version with the same actions. It auto-elevates to admin when needed, has a clean dark UI with rounded corners, and closes itself when you're done. No files are left behind.

The command version is useful when you're setting up a PC and just need to activate things quickly without downloading an app first. One line in PowerShell and you're done.

For the full app with settings, background themes and update checks, use `NovaApp.exe` from the [latest release](../../releases/latest).

## Is it safe?

Fair question for a tool that activates software.

- nova doesn't install anything in the background or add itself to startup.
- Every action tells you what it does before you run it.
- nova doesn't send anything anywhere. The only network requests are the activation scripts themselves and the update check against this repository.
- The command version (`irm nova.f4ir.nl | iex`) runs the same PowerShell script that's in this repository. You can read it before you run it.
- All the code is in this repository.

Some antivirus programs flag tools that run PowerShell and edit the registry. If that happens, it's a false positive. All the code is in this repository.

## Building

You need [Go](https://go.dev/) and [go-winres](https://github.com/nicenemo/go-winres).

```bash
# embed the icon
cd winres && go-winres make --in winres.json --arch amd64 --out ../rsrc && cd ..

# build
GOOS=windows CGO_ENABLED=0 go build -tags desktop,production -trimpath \
  -ldflags '-s -w -H windowsgui' -o build/NovaApp.exe .
```

The result is a single `NovaApp.exe` in `build/`. No installer needed.

## Project layout

```
nova/
  main.go            entry point
  app.go             Wails-bound methods (run steps, file I/O, admin check)
  project.go         project.json loader
  steps.go           step runner (PowerShell, download, registry)
  update.go          update checker (GitHub releases API)
  sys_windows.go     Windows-specific helpers
  frontend/
    index.html       shell
    app.js           UI logic, tabs, cards, toast, i18n
    nova.css          theme (dark, cyan accents)
    style.css         layout
    fx.js             background effects (twilight, code rain, waves)
    icons.js          inline SVG icons
    editor.js         edit mode (disabled in locked builds)
  serve/
    nova.ps1          command version (irm nova.f4ir.nl | iex)
  winres/             app icon in multiple sizes
  vastzetten.sh       build script for locked releases
```

## License

MIT, see [LICENSE](LICENSE).

nova is not affiliated with Microsoft or VMware. Product names belong to their owners.
