param([switch]$Interactive,[switch]$TestInstall,[switch]$Repair,[switch]$Rollback)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$version='1.1.2.7'
$root=if ($TestInstall) {Join-Path $PSScriptRoot 'Preview'} else {Join-Path $env:LOCALAPPDATA 'Programs\Grace'}
$dir=Join-Path $root $version
$env:Path="$env:ProgramFiles\nodejs;$env:Path"
function Test-GraceNode {
    if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) {return $false}
    $ErrorActionPreference='Continue'
    & node.exe -e "process.exit(require('node:sqlite').DatabaseSync?0:1)" 2>$null
    return ($LASTEXITCODE -eq 0)
}
if (!([Environment]::Is64BitOperatingSystem)) {throw 'Grace requires 64-bit Windows.'}
$edge=@([Environment]::GetFolderPath('ProgramFilesX86'),$env:ProgramFiles,$env:LOCALAPPDATA) | Where-Object {Test-Path -LiteralPath "$_\Microsoft\Edge\Application\msedge.exe"}
if (!$edge) {throw 'Install Microsoft Edge first or use Start MyAgent.cmd in the app folder.'}
if (!(Test-GraceNode)) {
    if (!$Interactive -or $TestInstall -or !(Get-Command winget.exe -ErrorAction SilentlyContinue)) {throw 'Install Node.js LTS with SQLite and run setup again.'}
    if ((Read-Host 'Grace needs Node.js with SQLite. Install Node.js LTS with Windows Package Manager? [y/N]') -ne 'y') {throw 'Setup cancelled.'}
    winget.exe install --id OpenJS.NodeJS.LTS -e --source winget
    if (!(Test-GraceNode)) {throw 'Restart setup after installing Node.js LTS.'}
}
if (!(Test-Path "$PSScriptRoot\app\desktop.mjs")) {throw 'Extract the entire Grace setup zip first.'}
$files=Get-ChildItem -LiteralPath "$PSScriptRoot\app" -File
function Confirm-GraceFiles($folder) {
    foreach ($file in $files) {
        $path=Join-Path $folder $file.Name
        if (!(Test-Path -LiteralPath $path -PathType Leaf) -or (Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $path).Hash) {return $false}
    }
    return $true
}
if ($Rollback) {
    if ($Repair) {throw 'Choose repair or rollback.'}
    $version='1.1.2.6'
    $dir=Join-Path $root $version
    foreach ($name in 'start-desktop.ps1','launch.mjs','desktop.mjs','storage.mjs','Start MyAgent.cmd','server.mjs','index.html') {
        if (!(Test-Path -LiteralPath "$dir\$name" -PathType Leaf)) {throw 'Previous desktop installation is unavailable.'}
    }
    if (!(Select-String -LiteralPath "$dir\storage.mjs" -SimpleMatch "const version='$version'" -Quiet)) {throw 'Previous version mismatch.'}
    $flags=if ($TestInstall) {'--test'} else {''}
    & node "$PSScriptRoot\app\desktop-rollback.mjs" "$dir" $flags
    if ($LASTEXITCODE) {throw 'Rollback blocked. Shortcuts unchanged.'}
} elseif (!(Confirm-GraceFiles $dir)) {
    $exists=Test-Path -LiteralPath $dir
    if ($exists -and !$Repair) {throw 'Installed files differ. Close Grace and run Repair Grace.cmd to preserve this copy and replace the application files.'}
    [void][IO.Directory]::CreateDirectory($root)
    $stage=Join-Path $root ([guid]::NewGuid().ToString())
    [void][IO.Directory]::CreateDirectory($stage)
    foreach ($file in $files) {Copy-Item -LiteralPath $file.FullName -Destination $stage}
    if (!(Confirm-GraceFiles $stage)) {throw 'Staged application verification failed.'}
    if ($exists) {
        $saved="$dir-before-repair-$([guid]::NewGuid())"
        [IO.Directory]::Move($dir,$saved)
        Write-Output "Previous files preserved in $saved"
    }
    try {[IO.Directory]::Move($stage,$dir)}
    catch {
        if ($exists -and !(Test-Path -LiteralPath $dir)) {[IO.Directory]::Move($saved,$dir)}
        throw
    }
}
# A multi-resolution Windows icon with a rising line forming the G.
$writer=[IO.BinaryWriter]::new([IO.File]::Create("$dir\Grace.ico"))
$sizes=16,24,32,48,64,128,256
$writer.Write([int16]0)
$writer.Write([int16]1)
$writer.Write([int16]$sizes.Count)
$offset=6+16*$sizes.Count
$images=@()
foreach ($size in $sizes) {
    $bitmap=[Drawing.Bitmap]::new($size,$size)
    $g=[Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode='AntiAlias'
    $g.ScaleTransform(($size/256),($size/256))
    $g.FillEllipse([Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(13,30,48)),2,2,252,252)
    $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(118,187,255),23)
    $pen.StartCap='Round'
    $pen.EndCap='Round'
    $g.DrawArc($pen,51,51,154,154,4,302)
    $pen.Color=[Drawing.Color]::FromArgb(94,236,191)
    $g.DrawLines($pen,[Drawing.Point[]]@([Drawing.Point]::new(108,145),[Drawing.Point]::new(139,116),[Drawing.Point]::new(161,137),[Drawing.Point]::new(210,89)))
    $mem=[IO.MemoryStream]::new()
    $bitmap.Save($mem,[Drawing.Imaging.ImageFormat]::Png)
    $images+=,($mem.ToArray())
    $writer.Write([byte]($size%256))
    $writer.Write([byte]($size%256))
    $writer.Write([int16]0)
    $writer.Write([int16]1)
    $writer.Write([int16]32)
    $writer.Write([int]$mem.Length)
    $writer.Write([int]$offset)
    $offset+=$mem.Length
    $mem.Dispose()
    $pen.Dispose()
    $g.Dispose()
    $bitmap.Dispose()
}
foreach ($image in $images) {$writer.Write([byte[]]$image)}
$writer.Dispose()


$folders=if ($TestInstall) {"$root\Desktop","$root\Programs"} else {
    [Environment]::GetFolderPath('DesktopDirectory'),[Environment]::GetFolderPath('Programs')
}
$shell=New-Object -ComObject WScript.Shell
foreach ($folder in $folders) {
    [void][IO.Directory]::CreateDirectory($folder)
    $path=Join-Path $folder 'Grace.lnk'
    $link=$shell.CreateShortcut($path)
    if ((Test-Path -LiteralPath $path) -and !($link.Description -eq 'Grace Finance' -and (Split-Path -Parent $link.WorkingDirectory) -eq $root)) {throw "Existing shortcut at $path. Rename it before installing."}
    $link.TargetPath="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $link.Arguments='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$dir+'\start-desktop.ps1"'
    $link.WorkingDirectory=$dir
    $link.IconLocation="$dir\Grace.ico,0"
    $link.Description='Grace Finance'
    $link.Save()
    if ($shell.CreateShortcut($path).Arguments -ne $link.Arguments) {throw 'Shortcut verification failed'}
}
Write-Output "Installed Grace $version in $dir"

if ($Interactive -and !$TestInstall) {
    Write-Output 'Open Grace from the Desktop or Start menu. About Grace recommends a model for this PC.'
    if ((Read-Host 'Choose optional local AI and voice downloads now? [y/N]') -eq 'y') {
        & "$PSScriptRoot\Configure Grace.cmd"
    }
}
