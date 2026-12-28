Set-Location -LiteralPath $PSScriptRoot
& '.\Start MyAgent.cmd' desktop
if ($LASTEXITCODE -and !$env:GRACE_DESKTOP_TEST) {
    Add-Type -AssemblyName System.Windows.Forms
    [void][Windows.Forms.MessageBox]::Show("Check Microsoft Edge and Node.js, or run Start MyAgent.cmd in $PSScriptRoot for details.",'Grace could not start')
}
exit $LASTEXITCODE
