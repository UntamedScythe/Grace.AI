param([switch]$TestInstall)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$version='0.9.9.3'
$root=if ($TestInstall) {Join-Path $PSScriptRoot 'Preview'} else {Join-Path $env:LOCALAPPDATA 'Programs\Grace'}
$dir=Join-Path $root $version
$env:Path="$env:ProgramFiles\nodejs;$env:Path"
& node -e "process.exit(require('node:sqlite').DatabaseSync?0:1)"
if ($LASTEXITCODE) {throw 'Run Setup AI.cmd to install Node.js first.'}
if (!(Test-Path "$PSScriptRoot\app\desktop.mjs")) {throw 'Extract the entire Grace setup zip first.'}
$files=Get-ChildItem -LiteralPath "$PSScriptRoot\app" -File
if (!(Test-Path -LiteralPath $dir)) {
    [void][IO.Directory]::CreateDirectory($root)
    $stage=Join-Path $root ([guid]::NewGuid().ToString())
    [void][IO.Directory]::CreateDirectory($stage)
    foreach ($file in $files) {Copy-Item -LiteralPath $file.FullName -Destination $stage}
    [IO.Directory]::Move($stage,$dir)
}
foreach ($file in $files) {
    if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $dir $file.Name)).Hash) {
        throw "Existing installation differs. Check $dir before reinstalling."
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
    if ((Test-Path -LiteralPath $path) -and $link.WorkingDirectory -ne $dir -and !($link.Description -eq 'Grace Finance' -and (Split-Path -Parent $link.WorkingDirectory) -eq $root)) {throw "Existing shortcut at $path. Rename it before installing."}
    $link.TargetPath="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $link.Arguments='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$dir+'\start-desktop.ps1"'
    $link.WorkingDirectory=$dir
    $link.IconLocation="$dir\Grace.ico,0"
    $link.Description='Grace Finance'
    $link.Save()
    if ($shell.CreateShortcut($path).Arguments -ne $link.Arguments) {throw 'Shortcut verification failed'}
}
Write-Output "Installed Grace $version in $dir"
