$d = Join-Path $env:TEMP "Nova_$(Get-Random)"
New-Item -ItemType Directory -Path $d -Force | Out-Null
$exe = Join-Path $d "Nova.exe"
Write-Host "Downloading Nova..." -ForegroundColor Cyan
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try { Invoke-WebRequest -Uri "https://nova.f4ir.nl/Nova.exe" -OutFile $exe -UseBasicParsing }
catch { Write-Host "Download failed." -ForegroundColor Red; Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue; exit 1 }
Write-Host "Starting Nova..." -ForegroundColor Cyan
$p = Start-Process -FilePath $exe -PassThru
$p.WaitForExit()
Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue
