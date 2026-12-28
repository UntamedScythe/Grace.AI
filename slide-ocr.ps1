$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]
$bridge = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-WindowsOperation($operation,[type]$target) {
 $task=$bridge.MakeGenericMethod($target).Invoke($null,@($operation))
 return $task.GetAwaiter().GetResult()
}
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'))
if(!$engine){throw 'Install English OCR in Windows language settings.'}
$bytes=[Convert]::FromBase64String([Console]::In.ReadToEnd())
$stream=[Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
$writer=[Windows.Storage.Streams.DataWriter]::new($stream)
try {
 $writer.WriteBytes($bytes)
 $null=Wait-WindowsOperation ($writer.StoreAsync()) ([uint32])
 $stream.Seek(0)
 $decoder=Wait-WindowsOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
 $bitmap=Wait-WindowsOperation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
 $result=Wait-WindowsOperation ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 [Console]::Write(($result.Lines | ForEach-Object { $_.Text }) -join [Environment]::NewLine)
} finally {
 if($bitmap){$bitmap.Dispose()}
 $writer.Dispose()
 $stream.Dispose()
}
