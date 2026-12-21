package main

import (
	"embed"
	"fmt"
	"io/fs"
	"os"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend
var assets embed.FS

func main() {
	if len(os.Args) == 4 && os.Args[1] == "--run-steps" { // beheerder-kopie
		os.Exit(childRun(os.Args[2], os.Args[3]))
	}
	if hasArg("--check") { // testen over ssh: laat zien wat de app ziet
		p, err := loadProject()
		fmt.Printf("vast: %v  admin: %v  map: %s  fout: %v\n", locked(), isAdmin(), dataDir(), err)
		for _, t := range p.Tabs {
			fmt.Printf("tab %s (%d)\n", t.Name, len(t.Items))
		}
		return
	}
	front, _ := fs.Sub(assets, "frontend")
	title := "Nova"
	if p, err := loadProject(); err == nil && p.Name != "" {
		title = p.Name
	}
	app := &App{}
	err := wails.Run(&options.App{
		Title:            title,
		Width:            1180,
		Height:           760,
		MinWidth:         900,
		MinHeight:        600,
		Frameless:        true,
		BackgroundColour: &options.RGBA{R: 9, G: 7, B: 18, A: 255},
		AssetServer:      &assetserver.Options{Assets: front},
		OnStartup:        app.startup,
		Bind:             []any{app},
		Windows: &windows.Options{
			Theme:               windows.Dark,
			WebviewUserDataPath: dataDir(),
		},
	})
	if err != nil {
		fmt.Println("Fout:", err)
	}
}
