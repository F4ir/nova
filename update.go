package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type Release struct {
	TagName string `json:"tag_name"`
	HTMLURL string `json:"html_url"`
	Assets  []struct {
		Name               string `json:"name"`
		BrowserDownloadURL string `json:"browser_download_url"`
	} `json:"assets"`
}

const ghRepo = "F4ir/Nova"

func (a *App) CheckUpdate() map[string]string {
	result := map[string]string{}
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Get(fmt.Sprintf("https://api.github.com/repos/%s/releases/latest", ghRepo))
	if err != nil {
		result["error"] = err.Error()
		return result
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		result["error"] = fmt.Sprintf("HTTP %d", resp.StatusCode)
		return result
	}
	var rel Release
	if err := json.NewDecoder(resp.Body).Decode(&rel); err != nil {
		result["error"] = err.Error()
		return result
	}
	latest := strings.TrimPrefix(rel.TagName, "v")
	p, _ := loadProject()
	current := p.Version
	if current == "" {
		current = "1.0"
	}
	result["current"] = current
	result["latest"] = latest
	result["url"] = rel.HTMLURL
	if latest != current {
		result["update"] = "true"
		for _, asset := range rel.Assets {
			if strings.HasSuffix(strings.ToLower(asset.Name), ".exe") {
				result["download"] = asset.BrowserDownloadURL
				break
			}
		}
	}
	return result
}

func (a *App) OpenURL(url string) {
	openTarget(url, "")
}
