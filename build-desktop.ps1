$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stage="$PSScriptRoot\cache\desktop\build-$([guid]::NewGuid())"
[void][IO.Directory]::CreateDirectory("$stage\app")
[void][IO.Directory]::CreateDirectory("$PSScriptRoot\dist")
$files=git ls-files -- '*.js' '*.mjs' '*.cmd' '*.html' '*.css' '*.md' 'slide-ocr.ps1' 'start-desktop.ps1'
if ($LASTEXITCODE -or $files -notcontains 'desktop.mjs' -or $files -notcontains 'start-desktop.ps1') {throw 'Build from the Git checkout with all sources tracked'}
foreach ($file in $files) {
    if ($file -match '^(test|verify|bench|lifecycle|check-sources)' -or $file -match '[/\\]') {continue}
    Copy-Item -LiteralPath $file -Destination "$stage\app"
}
Copy-Item -LiteralPath install-desktop.ps1 -Destination $stage
@'
@echo off
powershell.exe -NoProfile -File "%~dp0install-desktop.ps1"
pause
'@ | Set-Content -Encoding ascii -LiteralPath "$stage\Install Grace.cmd"
foreach ($mode in 'Repair','Rollback') {
    $cmd=Get-Content -Raw -LiteralPath "$stage\Install Grace.cmd"
    $cmd.Replace('install-desktop.ps1"','install-desktop.ps1" -'+$mode) | Set-Content -Encoding ascii -LiteralPath "$stage\$mode Grace.cmd"
}
[IO.Compression.ZipFile]::CreateFromDirectory($stage,"$stage.zip")
Copy-Item -LiteralPath "$stage.zip" -Destination "$PSScriptRoot\dist\Grace-0.9.9.4-Setup.zip" -Force
Get-FileHash "$PSScriptRoot\dist\Grace-0.9.9.4-Setup.zip"
