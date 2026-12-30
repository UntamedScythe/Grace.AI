param([switch]$Mic)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$dir="$PSScriptRoot\cache\desktop\test-$([guid]::NewGuid())"
Expand-Archive -LiteralPath dist\Grace-1.1.2.6-Setup.zip -DestinationPath $dir
$env:GRACE_PROFILE_ROOT="$dir\Isolated"
$env:GRACE_DESKTOP_TEST='1'
function Invoke-TestSetup {
    powershell.exe -NoProfile -File "$dir\install-desktop.ps1" -TestInstall @args
    if ($LASTEXITCODE) {throw 'Installer test failed'}
}
function Test-GraceWindow {
    Start-Process -FilePath "$dir\Preview\Desktop\Grace.lnk" -WindowStyle Hidden
    node verify-desktop.mjs @args
    if ($LASTEXITCODE) {throw 'Desktop check failed'}
}
Invoke-TestSetup
$app="$dir\Preview\1.1.2.6"
Set-Content -LiteralPath "$app\resources.js" -Value 'repair fixture'
Invoke-TestSetup -Repair
if ((Get-Content "$app-before-repair-*\resources.js") -ne 'repair fixture') {throw 'Missing preserved files'}
Invoke-TestSetup
$env:GRACE_PROFILE_ROOT="$dir\Fresh"
Test-GraceWindow --fresh
Test-GraceWindow --returning
$env:GRACE_PROFILE_ROOT="$dir\Isolated"
node --input-type=module -e "import {createStore} from './storage.mjs';const db=createStore(process.argv[1]);db.dispatch({action:'boot',legacy:{research:'no','grace.note.AAPL':JSON.stringify('Browser sample')}});db.close()" "$app\private"
if ($LASTEXITCODE) {throw 'Sample database failed'}
if ($Mic) {Test-GraceWindow --migrated --mic} else {Test-GraceWindow --migrated}
if (Test-Path -LiteralPath dist\Grace-1.1.2.5-Setup.zip) {
    Expand-Archive -LiteralPath dist\Grace-1.1.2.5-Setup.zip -DestinationPath "$dir\Old"
    Copy-Item -LiteralPath "$dir\Old\app" -Destination "$dir\Preview\1.1.2.5" -Recurse
    Invoke-TestSetup -Rollback
    Test-GraceWindow --migrated --previous
    Invoke-TestSetup
    Test-GraceWindow --migrated
} else {Write-Warning 'Previous ZIP missing. Desktop rollback test skipped.'}
