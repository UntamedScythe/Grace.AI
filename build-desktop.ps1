$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stage="$PSScriptRoot\cache\desktop\build-$([guid]::NewGuid())"
[void][IO.Directory]::CreateDirectory("$stage\app")
[void][IO.Directory]::CreateDirectory("$PSScriptRoot\dist")
$files=git ls-files -- '*.js' '*.mjs' '*.cmd' '*.html' '*.css' '*.md' 'slide-ocr.ps1' 'start-desktop.ps1'
if ($LASTEXITCODE -or $files -notcontains 'desktop.mjs' -or $files -notcontains 'start-desktop.ps1') {throw 'Build from the Git checkout with all sources tracked'}
foreach ($file in $files) {
    if ($file -eq 'Configure Grace.cmd' -or $file -match '^(test|verify|bench|lifecycle|check-sources)' -or $file -match '[/\\]') {continue}
    Copy-Item -LiteralPath $file -Destination "$stage\app"
}
Copy-Item -LiteralPath install-desktop.ps1,'Configure Grace.cmd','START HERE.md' -Destination $stage
@'
@echo off
powershell.exe -NoProfile -File "%~dp0install-desktop.ps1" -Interactive
pause
'@ | Set-Content -Encoding ascii -LiteralPath "$stage\Install Grace.cmd"
foreach ($mode in 'Repair','Rollback') {
    $cmd=Get-Content -Raw -LiteralPath "$stage\Install Grace.cmd"
    $cmd.Replace('install-desktop.ps1" -Interactive','install-desktop.ps1" -'+$mode) | Set-Content -Encoding ascii -LiteralPath "$stage\$mode Grace.cmd"
}
foreach ($item in Get-ChildItem -LiteralPath $stage -File -Recurse) {
    if ($item.Extension -notin '.js','.mjs','.css','.html','.cmd','.ps1','.md') {throw "Unexpected file $($item.Name)"}
    $content=[IO.File]::ReadAllText($item.FullName)
    if ($content -match '(?i)\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|[A-Z]:[\\/]Users[\\/]|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_') {throw "Review personal information in $($item.Name)"}
    if ($item.Extension -eq '.cmd') {[IO.File]::WriteAllText($item.FullName,($content -replace '\r?\n',"`r`n"))}
}
[IO.Compression.ZipFile]::CreateFromDirectory($stage,"$stage.zip")
Copy-Item -LiteralPath "$stage.zip" -Destination "$PSScriptRoot\dist\Grace-1.1.3.2-Setup.zip" -Force
Get-FileHash "$PSScriptRoot\dist\Grace-1.1.3.2-Setup.zip"
