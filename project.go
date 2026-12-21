package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
)

// Een project = de app die je zelf in elkaar zet: tabjes met knoppen, schakelaars en kopjes.
type Project struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Version string `json:"version"`
	Maker   string `json:"maker"`
	Tabs    []Tab  `json:"tabs"`
}

type Tab struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Icon  string `json:"icon"`
	Desc  string `json:"desc,omitempty"`
	Items []Item `json:"items"`
}

type Item struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"` // button | toggle | text
	Title   string `json:"title"`
	Desc    string `json:"desc,omitempty"`
	Icon    string `json:"icon,omitempty"`
	Color   string `json:"color,omitempty"`
	Label   string `json:"label,omitempty"` // tekst op de knop
	Confirm bool   `json:"confirm,omitempty"`
	Admin   bool   `json:"admin,omitempty"`
	Wide    bool   `json:"wide,omitempty"`
	I18n     string `json:"i18n,omitempty"`
	I18nDesc string `json:"i18nDesc,omitempty"`
	Steps   []Step `json:"steps,omitempty"` // knop, of schakelaar aan
	Off     []Step `json:"off,omitempty"`   // schakelaar uit
	Check   *Check `json:"check,omitempty"` // hoe weet de schakelaar of hij aan staat
}

type Step struct {
	Type     string  `json:"type"`
	File     string  `json:"file,omitempty"`     // id van een opgeslagen bestand
	FileName string  `json:"fileName,omitempty"` // oorspronkelijke naam
	Folder   bool    `json:"folder,omitempty"`   // opgeslagen bestand is een ingepakte map
	Path     string  `json:"path,omitempty"`
	Name     string  `json:"name,omitempty"`
	Text     string  `json:"text,omitempty"`
	Args     string  `json:"args,omitempty"`
	Shell    string  `json:"shell,omitempty"` // cmd | powershell
	Mode     string  `json:"mode,omitempty"`
	Value    string  `json:"value,omitempty"`
	Seconds  float64 `json:"seconds,omitempty"`
	Hidden   bool    `json:"hidden,omitempty"`
	NoWait   bool    `json:"noWait,omitempty"`
	Keep     bool    `json:"keep,omitempty"` // bestaand bestand niet overschrijven
}

type Check struct {
	Type  string `json:"type"` // none | file | reg | process
	Path  string `json:"path,omitempty"`
	Name  string `json:"name,omitempty"`
	Value string `json:"value,omitempty"`
}

//go:embed all:locked
var lockedFS embed.FS

// locked: true als er een vastgezet project in de exe zit.
func locked() bool {
	_, err := fs.Stat(lockedFS, "locked/project.json")
	return err == nil
}

func newID() string {
	b := make([]byte, 6)
	rand.Read(b)
	return hex.EncodeToString(b)
}

// dataDir: %APPDATA%\Nova (bewerkbare versie) of %APPDATA%\<id> (vastgezette app).
func dataDir() string {
	base, err := os.UserConfigDir()
	if err != nil {
		base = os.TempDir()
	}
	name := "Nova"
	if locked() {
		if p, err := lockedProject(); err == nil && p.ID != "" {
			name = "Nova-" + p.ID
		}
	}
	d := filepath.Join(base, name)
	os.MkdirAll(d, 0o755)
	return d
}

func filesDir() string {
	d := filepath.Join(dataDir(), "files")
	os.MkdirAll(d, 0o755)
	return d
}

func lockedProject() (Project, error) {
	var p Project
	b, err := lockedFS.ReadFile("locked/project.json")
	if err != nil {
		return p, err
	}
	err = json.Unmarshal(b, &p)
	return p, err
}

var projMu sync.Mutex

func loadProject() (Project, error) {
	if locked() {
		return lockedProject()
	}
	projMu.Lock()
	defer projMu.Unlock()
	var p Project
	b, err := os.ReadFile(filepath.Join(dataDir(), "project.json"))
	if errors.Is(err, os.ErrNotExist) {
		return starterProject(), nil
	}
	if err != nil {
		return p, err
	}
	if err := json.Unmarshal(b, &p); err != nil {
		return p, err
	}
	if p.ID == "" {
		p.ID = newID()
	}
	return p, nil
}

func saveProject(p Project) error {
	if locked() {
		return errors.New("deze app is vastgezet")
	}
	projMu.Lock()
	defer projMu.Unlock()
	b, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return err
	}
	dir := dataDir()
	tmp := filepath.Join(dir, "project.json.tmp")
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	// vorige versie bewaren, voor de zekerheid
	cur := filepath.Join(dir, "project.json")
	if _, err := os.Stat(cur); err == nil {
		os.Rename(cur, filepath.Join(dir, "project.vorige.json"))
	}
	return os.Rename(tmp, cur)
}

func starterProject() Project {
	return Project{
		ID: newID(), Name: `Nova`, Version: `1.0`,
		Tabs: []Tab{
{
ID: `1a73dd30247f`,
Name: `Start`,
Icon: `home`,
Items: []Item{
{
ID: `start_hdr_001`,
Kind: `text`,
Title: `Welcome to Nova`,
I18n: `welcome`,
},
{
ID: `start_info_001`,
Kind: `text`,
Title: `Getting started`,
Desc: `Use the tabs on the left to activate Windows, Office, WinRAR or set up VMware. Each tab has everything you need.`,
I18n: `gettingStarted`,
I18nDesc: `startDesc`,
},
{
ID: `start_hdr_002`,
Kind: `text`,
Title: `What's included`,
I18n: `whatsIncluded`,
},
{
ID: `start_info_win`,
Kind: `text`,
Title: `Windows`,
Desc: `HWID activation (permanent) and KMS38 for Server editions`,
I18nDesc: `winDesc`,
},
{
ID: `start_info_off`,
Kind: `text`,
Title: `Office`,
Desc: `Activate with Ohook or install Office 365, 2024 LTSC or 2021 LTSC`,
I18nDesc: `offDesc`,
},
{
ID: `start_info_rar`,
Kind: `text`,
Title: `WinRAR`,
Desc: `Places a license file so WinRAR stops asking`,
I18nDesc: `rarDesc`,
},
{
ID: `start_info_vmw`,
Kind: `text`,
Title: `VMware`,
Desc: `Copy a license key or download the installer`,
I18nDesc: `vmwDesc`,
},
},
},
{
ID: `6d80f862fd2c`,
Name: `WinRAR`,
Icon: `folder`,
Items: []Item{
{
ID: `9bfc0e341ac3`,
Kind: `button`,
Title: `Activate WinRAR`,
Desc: `Places license file in WinRAR`,
Icon: `key`,
Label: `Activate`,
Confirm: true,
Admin: true,
Wide: true,
Steps: []Step{
{ Type: `write`, Path: `C:\Program Files\WinRAR\rarreg.key`, Text: `RAR registration data
WinRAR
Unlimited Company License
UID=4b914fb772c8376bf571
6412212250f5711ad072cf351cfa39e2851192daf8a362681bbb1d
cd48da1d14d995f0bbf960fce6cb5ffde62890079861be57638717
7131ced835ed65cc743d9777f2ea71a8e32c7e593cf66794343565
b41bcf56929486b8bcdac33d50ecf773996052598f1f556defffbd
982fbe71e93df6b6346c37a3890f3c7edc65d7f5455470d13d1190
6e6fb824bcf25f155547b5fc41901ad58c0992f570be1cf5608ba9
aef69d48c864bcd72d15163897773d314187f6a9af350808719796`, },
{ Type: `msg`, Text: `WinRAR activated!`, },
},
},
{
ID: `rar_install_001`,
Kind: `button`,
Title: `Install WinRAR`,
Desc: `Downloads and installs WinRAR (64-bit, English, silent)`,
Icon: `down`,
Label: `Install`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: "$d = \"$env:TEMP\\WinRAR_$(Get-Random)\"\nNew-Item -ItemType Directory -Path $d -Force | Out-Null\n[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\nWrite-Host \"Downloading WinRAR...\"\nInvoke-WebRequest -Uri \"https://www.win-rar.com/fileadmin/winrar-versions/winrar/winrar-x64-711.exe\" -OutFile \"$d\\winrar.exe\" -UseBasicParsing\nWrite-Host \"Installing...\"\nStart-Process -FilePath \"$d\\winrar.exe\" -ArgumentList \"/S\" -Wait\nRemove-Item -Path $d -Recurse -Force -ErrorAction SilentlyContinue\nWrite-Host \"WinRAR installed!\"", Shell: `powershell`, },
},
},
},
},
{
ID: `a1b2c3d4e5f6`,
Name: `Windows`,
Icon: `key`,
Items: []Item{
{
ID: `win_hwid_001`,
Kind: `button`,
Title: `Activate Windows (HWID)`,
Desc: `Permanent digital license linked to your hardware`,
Label: `Activate`,
Confirm: true,
Admin: true,
Wide: true,
Steps: []Step{
{ Type: `run`, Text: "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\n$URLs = @(\n  'https://raw.githubusercontent.com/massgravel/Microsoft-Activation-Scripts/6cfd6f455ffb4983ce567231d800f08c44c39f00/MAS/All-In-One-Version-KL/MAS_AIO.cmd',\n  'https://dev.azure.com/massgrave/Microsoft-Activation-Scripts/_apis/git/repositories/Microsoft-Activation-Scripts/items?path=/MAS/All-In-One-Version-KL/MAS_AIO.cmd&versionType=Commit&version=6cfd6f455ffb4983ce567231d800f08c44c39f00',\n  'https://git.activated.win/Microsoft-Activation-Scripts/plain/MAS/All-In-One-Version-KL/MAS_AIO.cmd?id=6cfd6f455ffb4983ce567231d800f08c44c39f00'\n)\n$response = $null\nforeach ($URL in $URLs | Sort-Object { Get-Random }) {\n  try { $response = Invoke-RestMethod $URL; break } catch {}\n}\nif (-not $response) { Write-Host 'Download failed'; exit 1 }\n$hash = 'FDB7D70AE8A9577C5C6B0B2947ED93E664AC4E2C7A58BBF3DB9ABE9D2F6B9F01'\n$s = New-Object IO.MemoryStream; $w = New-Object IO.StreamWriter $s; $w.Write($response); $w.Flush(); $s.Position = 0\n$h = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s)) -replace '-'\nif ($h -ne $hash) { Write-Host 'Hash mismatch'; exit 1 }\n$f = \"$env:SystemRoot\\Temp\\MAS_$(New-Guid).cmd\"\nSet-Content -Path $f -Value \"@::: $(New-Guid)`r`n$response\"\n$env:ComSpec = \"$env:SystemRoot\\system32\\cmd.exe\"\nStart-Process -FilePath $env:ComSpec -ArgumentList \"/c `\"\"$f`\" /HWID\"\" \" -Wait -Verb RunAs\nRemove-Item $f -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
{
ID: `win_kms38_001`,
Kind: `button`,
Title: `Activate Windows (KMS38)`,
Desc: `For Windows Server (active until 2038)`,
Label: `Activate`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\n$URLs = @(\n  'https://raw.githubusercontent.com/massgravel/Microsoft-Activation-Scripts/6cfd6f455ffb4983ce567231d800f08c44c39f00/MAS/All-In-One-Version-KL/MAS_AIO.cmd',\n  'https://dev.azure.com/massgrave/Microsoft-Activation-Scripts/_apis/git/repositories/Microsoft-Activation-Scripts/items?path=/MAS/All-In-One-Version-KL/MAS_AIO.cmd&versionType=Commit&version=6cfd6f455ffb4983ce567231d800f08c44c39f00',\n  'https://git.activated.win/Microsoft-Activation-Scripts/plain/MAS/All-In-One-Version-KL/MAS_AIO.cmd?id=6cfd6f455ffb4983ce567231d800f08c44c39f00'\n)\n$response = $null\nforeach ($URL in $URLs | Sort-Object { Get-Random }) {\n  try { $response = Invoke-RestMethod $URL; break } catch {}\n}\nif (-not $response) { Write-Host 'Download failed'; exit 1 }\n$hash = 'FDB7D70AE8A9577C5C6B0B2947ED93E664AC4E2C7A58BBF3DB9ABE9D2F6B9F01'\n$s = New-Object IO.MemoryStream; $w = New-Object IO.StreamWriter $s; $w.Write($response); $w.Flush(); $s.Position = 0\n$h = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s)) -replace '-'\nif ($h -ne $hash) { Write-Host 'Hash mismatch'; exit 1 }\n$f = \"$env:SystemRoot\\Temp\\MAS_$(New-Guid).cmd\"\nSet-Content -Path $f -Value \"@::: $(New-Guid)`r`n$response\"\n$env:ComSpec = \"$env:SystemRoot\\system32\\cmd.exe\"\nStart-Process -FilePath $env:ComSpec -ArgumentList \"/c `\"\"$f`\" /KMS38\"\" \" -Wait -Verb RunAs\nRemove-Item $f -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
},
},
{
ID: `b2c3d4e5f6a7`,
Name: `Office`,
Icon: `file`,
Items: []Item{
{
ID: `off_act_001`,
Kind: `button`,
Title: `Activate Office`,
Desc: `Permanent activation for installed Office (Ohook)`,
Label: `Activate`,
Confirm: true,
Admin: true,
Wide: true,
Steps: []Step{
{ Type: `run`, Text: "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\n$URLs = @(\n  'https://raw.githubusercontent.com/massgravel/Microsoft-Activation-Scripts/6cfd6f455ffb4983ce567231d800f08c44c39f00/MAS/All-In-One-Version-KL/MAS_AIO.cmd',\n  'https://dev.azure.com/massgrave/Microsoft-Activation-Scripts/_apis/git/repositories/Microsoft-Activation-Scripts/items?path=/MAS/All-In-One-Version-KL/MAS_AIO.cmd&versionType=Commit&version=6cfd6f455ffb4983ce567231d800f08c44c39f00',\n  'https://git.activated.win/Microsoft-Activation-Scripts/plain/MAS/All-In-One-Version-KL/MAS_AIO.cmd?id=6cfd6f455ffb4983ce567231d800f08c44c39f00'\n)\n$response = $null\nforeach ($URL in $URLs | Sort-Object { Get-Random }) {\n  try { $response = Invoke-RestMethod $URL; break } catch {}\n}\nif (-not $response) { Write-Host 'Download failed'; exit 1 }\n$hash = 'FDB7D70AE8A9577C5C6B0B2947ED93E664AC4E2C7A58BBF3DB9ABE9D2F6B9F01'\n$s = New-Object IO.MemoryStream; $w = New-Object IO.StreamWriter $s; $w.Write($response); $w.Flush(); $s.Position = 0\n$h = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s)) -replace '-'\nif ($h -ne $hash) { Write-Host 'Hash mismatch'; exit 1 }\n$f = \"$env:SystemRoot\\Temp\\MAS_$(New-Guid).cmd\"\nSet-Content -Path $f -Value \"@::: $(New-Guid)`r`n$response\"\n$env:ComSpec = \"$env:SystemRoot\\system32\\cmd.exe\"\nStart-Process -FilePath $env:ComSpec -ArgumentList \"/c `\"\"$f`\" /Ohook\"\" \" -Wait -Verb RunAs\nRemove-Item $f -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
{
ID: `off_hdr_install`,
Kind: `text`,
Title: `Install Office`,
},
{
ID: `off_365_001`,
Kind: `button`,
Title: `Office 365`,
Desc: `Word, Excel, PowerPoint, Outlook (English)`,
Label: `Install`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: "$d = \"$env:TEMP\\OfficeInstall_$(Get-Random)\"\nNew-Item -ItemType Directory -Path $d -Force | Out-Null\n$xml = @\"\n<Configuration>\n  <Add OfficeClientEdition=\"64\" Channel=\"Current\">\n    <Product ID=\"O365ProPlusRetail\">\n      <Language ID=\"en-us\" />\n      <ExcludeApp ID=\"Access\" />\n      <ExcludeApp ID=\"Groove\" />\n      <ExcludeApp ID=\"Lync\" />\n      <ExcludeApp ID=\"OneDrive\" />\n      <ExcludeApp ID=\"OneNote\" />\n      <ExcludeApp ID=\"Publisher\" />\n      <ExcludeApp ID=\"Teams\" />\n      <ExcludeApp ID=\"Bing\" />\n    </Product>\n  </Add>\n  <Display Level=\"Full\" AcceptEULA=\"TRUE\" />\n</Configuration>\n\"@\nSet-Content -Path \"$d\\config.xml\" -Value $xml\n[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\nInvoke-WebRequest -Uri 'https://officecdn.microsoft.com/pr/wsus/setup.exe' -OutFile \"$d\\setup.exe\" -UseBasicParsing\nStart-Process -FilePath \"$d\\setup.exe\" -ArgumentList \"/configure `\"$d\\config.xml`\"\" -Wait -Verb RunAs\nRemove-Item -Path $d -Recurse -Force -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
{
ID: `off_2024_001`,
Kind: `button`,
Title: `Office 2024 LTSC`,
Desc: `Word, Excel, PowerPoint (English)`,
Label: `Install`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: "$d = \"$env:TEMP\\OfficeInstall_$(Get-Random)\"\nNew-Item -ItemType Directory -Path $d -Force | Out-Null\n$xml = @\"\n<Configuration>\n  <Add OfficeClientEdition=\"64\" Channel=\"PerpetualVL2024\">\n    <Product ID=\"ProPlus2024Volume\">\n      <Language ID=\"en-us\" />\n      <ExcludeApp ID=\"Access\" />\n      <ExcludeApp ID=\"Groove\" />\n      <ExcludeApp ID=\"Lync\" />\n      <ExcludeApp ID=\"OneDrive\" />\n      <ExcludeApp ID=\"OneNote\" />\n      <ExcludeApp ID=\"Publisher\" />\n      <ExcludeApp ID=\"Teams\" />\n      <ExcludeApp ID=\"Bing\" />\n    </Product>\n  </Add>\n  <Display Level=\"Full\" AcceptEULA=\"TRUE\" />\n</Configuration>\n\"@\nSet-Content -Path \"$d\\config.xml\" -Value $xml\n[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\nInvoke-WebRequest -Uri 'https://officecdn.microsoft.com/pr/wsus/setup.exe' -OutFile \"$d\\setup.exe\" -UseBasicParsing\nStart-Process -FilePath \"$d\\setup.exe\" -ArgumentList \"/configure `\"$d\\config.xml`\"\" -Wait -Verb RunAs\nRemove-Item -Path $d -Recurse -Force -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
{
ID: `off_2021_001`,
Kind: `button`,
Title: `Office 2021 LTSC`,
Desc: `Word, Excel, PowerPoint (English)`,
Label: `Install`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: "$d = \"$env:TEMP\\OfficeInstall_$(Get-Random)\"\nNew-Item -ItemType Directory -Path $d -Force | Out-Null\n$xml = @\"\n<Configuration>\n  <Add OfficeClientEdition=\"64\" Channel=\"PerpetualVL2021\">\n    <Product ID=\"ProPlus2021Volume\">\n      <Language ID=\"en-us\" />\n      <ExcludeApp ID=\"Access\" />\n      <ExcludeApp ID=\"Groove\" />\n      <ExcludeApp ID=\"Lync\" />\n      <ExcludeApp ID=\"OneDrive\" />\n      <ExcludeApp ID=\"OneNote\" />\n      <ExcludeApp ID=\"Publisher\" />\n      <ExcludeApp ID=\"Teams\" />\n      <ExcludeApp ID=\"Bing\" />\n    </Product>\n  </Add>\n  <Display Level=\"Full\" AcceptEULA=\"TRUE\" />\n</Configuration>\n\"@\nSet-Content -Path \"$d\\config.xml\" -Value $xml\n[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\nInvoke-WebRequest -Uri 'https://officecdn.microsoft.com/pr/wsus/setup.exe' -OutFile \"$d\\setup.exe\" -UseBasicParsing\nStart-Process -FilePath \"$d\\setup.exe\" -ArgumentList \"/configure `\"$d\\config.xml`\"\" -Wait -Verb RunAs\nRemove-Item -Path $d -Recurse -Force -ErrorAction SilentlyContinue", Shell: `powershell`, },
},
},
},
},
{
ID: `c3d4e5f6a7b8`,
Name: `VMware`,
Icon: `terminal`,
Items: []Item{
{
ID: `vmw_key_001`,
Kind: `button`,
Title: `Copy License Key`,
Desc: `Copies a random license key to your clipboard`,
Icon: `key`,
Label: `Copy Key`,
Confirm: true,
Wide: true,
Steps: []Step{
{ Type: `run`, Text: "$keys = @(\n  '4U612-DN31H-MJEJ0-0V0Z4-978HD',\n  '5G44H-ACH50-0J4C9-1VC5P-CY0QD',\n  'JC000-8G047-MJDF1-0H3E6-8QR5F',\n  'JV2NU-0XL5N-0J4Q8-0T0E6-8GH56',\n  'JZ6E0-4R1E0-HJ1Q0-1R8NH-3AK28',\n  '0Z48K-4X29Q-MJE80-113GK-C7K3A',\n  'HF4H0-46K80-MJ8D9-1KAZP-CKK12',\n  'NY69H-2N05P-HJ170-1V1ZM-CG222',\n  '4C45A-D8J0H-HJ5T0-1T25H-92A76',\n  '0Z4H2-0WK9K-4JE10-0T9G6-9C8M4',\n  '5F0TK-A5J05-MJDU9-103ZP-2GUL0',\n  'HY0W0-8NK11-HJ4D8-02AE2-1GH54',\n  'JV4RK-4Y29N-MJ5F8-12CXP-8L836',\n  '5F4RU-D5351-4J8V1-0U2X2-06078',\n  '1Y2R0-AHJ9P-4J8L0-1997P-C3056',\n  'HZ0TA-DX280-0J0D0-00AZ2-8FA56',\n  '0Z4WU-AZ04L-0J919-1C9EK-9QALD',\n  '4U4JR-6ML9Q-4JDT0-0CAZ2-8CHQ8',\n  'HY492-4Q217-0JD48-021E0-8PH46',\n  '5U4HH-2Q053-MJE20-108ZP-CZ8Q6',\n  'MZ6MR-AVL13-0J5N0-1T87K-2YKPD',\n  'JV6W2-6VJDH-MJ0Y9-11AQH-2PH16',\n  '0Y0W8-AJ147-0J0T8-0TAN2-9GKH6',\n  '4U2NR-FLL5Q-HJ4H9-0J8N4-AY0ND',\n  'HV4WK-DR015-MJ559-1C15P-9C8N6',\n  '4A692-07KE0-4JE11-0R9E2-AY0P2',\n  'NC0D2-4E19P-HJ4P8-100EH-2GA5F',\n  '0V6T8-DZJD4-0JDR9-12CEP-3ZH42',\n  'HA0NU-2224H-0J541-1K8QM-2L80A',\n  'MY2XH-2P153-HJ8X0-0U2X4-3VU68',\n  '0U0N8-6LJE1-0J4T9-0C3N4-1PHPF',\n  '5U0XK-AJJ16-0J4U0-002N0-AFUKA',\n  'MU45A-2L386-4JDM9-1J17H-9YA32',\n  '1V60K-4W25P-MJ0A1-132ZH-83RH6',\n  'MY6EH-8KLE3-4J5N0-0T950-3VR40',\n  '4Z09R-6YK12-HJ500-0J1G0-CK022',\n  '0Y2MA-AJJ54-4J0J8-0V972-CF0Q0',\n  '0Y042-8QL86-4J9R8-0HAX4-CQKH0',\n  '1Z4JU-FU191-4J9K8-119NP-9VH10',\n  'NG45U-FD207-4J071-1T9XP-9AKLA',\n  '4G040-D93D0-4J4J8-1A8QP-9GAHA',\n  'JU24U-AJ156-MJEZ0-1T3NP-8F078',\n  '0F2WU-A039J-4J9R1-1JCNH-2CKQF',\n  '0U45A-6QK16-HJE88-03AE2-0YA42',\n  '4A6D0-63L92-HJ0J0-0C8Q0-0ZA4D',\n  'MA0H0-D5K0H-0JD41-118EH-172PF',\n  '0V2EU-4W0D5-4J019-190ZP-2CK40',\n  '1V48U-DWHDN-HJ0C1-1U2GM-C3U64',\n  '0G2HU-ACJDK-HJ9J8-0A1N0-2YH5D',\n  'HY45K-8KK96-MJ8E0-0UCQ4-0UH72',\n  '4Z6TK-8U24J-MJ511-0V8N6-CLUJ8',\n  '5G24A-FGJ46-0J4U9-11AEK-3ZU42',\n  '1G6X2-0A1E6-4JEV9-0RCQ0-8UAK2',\n  '0V052-0RLE7-MJ5R0-0HCQ6-03HP2',\n  '1V450-6YHE2-0J4A8-002Z6-9LA5F',\n  '4F0NA-23JD3-0JDH8-008Q4-3Q2PF',\n  'NF4DU-8739N-MJ0P9-009X2-AY8M6',\n  '5V68A-ATJ8K-HJ5L0-0T850-CFAPD',\n  'JC4T2-AD053-4J978-0U8X6-92830',\n  'HG282-0E0DP-4J0E0-0AAE2-AF0L2',\n  'MF40R-F6HE7-0J1D8-0KAX0-AKRPA',\n  'NV0JK-4UHEN-4J569-1017H-AUU74',\n  '0U612-6N0E0-MJ801-000E2-A6H52',\n  'JU6R8-DPL0Q-MJ0Z1-1C3GK-AU264',\n  'MA29R-6129N-0JED1-0HA50-1606F',\n  '5A29U-06100-0JDK0-0L9Z4-3UA54',\n  '0U4R2-8JH80-0J411-0T874-2G06D',\n  'JZ08A-0R317-MJEZ0-1AC5H-1AHP8',\n  'MY6EA-AM0E6-MJ4D1-0K2G2-C28N8',\n  'JV29R-AR11J-MJ9Y1-0HAQ6-82RN4',\n  'HC2D2-6E3E6-0JDW1-113GM-17060',\n  'HZ01U-AW107-0J1N1-1A8GK-9220F',\n  'JC0D8-F93E4-HJ9Q9-088N6-96A7F',\n  'NY2WA-AQ10H-MJ0Z1-0RAX6-1YAL6',\n  '4V25U-DV384-MJEH8-0L870-3PU76',\n  '4A058-20J1J-0JET1-1A25H-8A0L6',\n  '5U09A-FLJ12-4J9U8-0K2Q6-AZ8MD',\n  'NF2XU-A5297-HJ1F0-1JAXM-86RL4',\n  '5V4WR-6X1E1-0JEU8-0H3G6-27R20',\n  'JY048-DM15L-0J9Y0-0L3E2-3200D',\n  'NZ0H8-4XJ07-MJ1P0-1H9EP-0FH38',\n  'HU0TR-AMHEM-HJ0E0-0U2E2-ACK34',\n  '5C6X8-DG15K-4J8V1-0V2G4-8ZA0F',\n  'HU4NU-FPH14-4J050-0U8G6-3U06A',\n  'MF4X0-45H14-HJEE8-0U2G6-1GR20',\n  'JG44R-8E105-4J5Q1-1V9EP-AFKH6',\n  '5C4T2-49H92-HJ539-0V952-17R3F',\n  '1G2NK-4D2D6-MJ0C9-0R2G0-32A7A',\n  '0F45U-8420N-0J111-181EH-22K2A',\n  'NU29K-2M24J-MJE60-139ZH-AC244',\n  'MF2J0-F73DM-0J9W8-03AZ0-1YU6A',\n  'MF452-63K17-4J0E0-18ANP-8P808',\n  '4Z6TR-0UL4P-4J5H8-1K87P-1LRK2',\n  'HV4XH-0UJ4P-HJ1X1-0C3N0-2KKK4',\n  '5F05A-02KD3-4J039-1A8NP-0KA7A',\n  '1V280-8WK4M-0J828-100XH-ACHN4',\n  '4Y4W8-8H34K-4J9R8-03CN6-A2200',\n  '5G28H-FEL10-HJDV9-0VAG6-37UL8',\n  'HC092-8AJE7-HJ5M1-119QK-3V0N2',\n  '4C690-09H4K-HJE08-1215M-3G8H4'\n)\n$key = $keys | Get-Random\nSet-Clipboard -Value $key\nWrite-Host \"Key copied to clipboard:`n`n$key`n`nPaste it in VMware at Help > Enter a License Key\"", Shell: `powershell`, },
},
},
{
ID: `vmw_install_001`,
Kind: `button`,
Title: `Install VMware`,
Desc: `Downloads and runs VMware Workstation Pro 17`,
Icon: `down`,
Label: `Install`,
Confirm: true,
Admin: true,
Steps: []Step{
{ Type: `run`, Text: `$d = "$env:TEMP\VMwareInstall"
New-Item -ItemType Directory -Path $d -Force | Out-Null
$exe = "$d\VMware-workstation.exe"
if (!(Test-Path $exe)) {
  Write-Host 'Downloading VMware Workstation Pro 17...'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri 'https://softwareupdate.vmware.com/cds/vmw-desktop/ws/17.6.2/24409262/windows/core/VMware-workstation-17.6.2-24409262.exe.tar' -OutFile "$d\vmware.tar" -UseBasicParsing
  if (Test-Path "$d\vmware.tar") {
    tar -xf "$d\vmware.tar" -C $d
    $found = Get-ChildItem -Path $d -Filter '*.exe' -Recurse | Where-Object { $_.Name -like 'VMware-workstation*' } | Select-Object -First 1
    if ($found) { Move-Item $found.FullName $exe -Force }
    Remove-Item "$d\vmware.tar" -Force
  }
}
if (Test-Path $exe) {
  Write-Host 'Starting installer...'
  Start-Process -FilePath $exe -Verb RunAs
} else {
  Write-Host 'Download failed. Download manually from broadcom.com'
}`, Shell: `powershell`, },
},
},
},
},
		},
	}
}

// openStored opent een opgeslagen bestand (uit de map files, of uit de exe als hij vastgezet is).
func openStored(id string) (io.ReadCloser, int64, error) {
	if id == "" || filepath.Base(id) != id {
		return nil, 0, errors.New("geen bestand gekozen")
	}
	if locked() {
		f, err := lockedFS.Open("locked/files/" + id)
		if err != nil {
			return nil, 0, err
		}
		st, _ := f.Stat()
		return f, st.Size(), nil
	}
	f, err := os.Open(filepath.Join(filesDir(), id))
	if err != nil {
		return nil, 0, err
	}
	st, _ := f.Stat()
	return f, st.Size(), nil
}
