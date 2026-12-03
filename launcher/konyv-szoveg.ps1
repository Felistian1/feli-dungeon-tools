# Új PDF kereshető szövegének elkészítése a Windows szövegfelismerőjével (angol könyvekhez; kb. fél mp oldalanként).
# Futtatás:  powershell -ExecutionPolicy Bypass -File launcher\konyv-szoveg.ps1
# Csak azokhoz a könyvekhez készít, amelyeknek még nincs fájljuk a „PDF BOOKS\.kereses” mappában.
# Egy könyv újrafelismeréséhez előbb töröld onnan az azonos nevű .txt-t.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$books = Join-Path $root 'PDF BOOKS'
$out = Join-Path $books '.kereses'
[IO.Directory]::CreateDirectory($out) | Out-Null
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$wm = Join-Path $env:WINDIR 'System32\WinMetadata'
$exe = Join-Path $env:TEMP 'feli-konyv-ocr.exe'
$refs = 'System.Runtime.dll', 'System.Runtime.InteropServices.WindowsRuntime.dll', 'System.Runtime.WindowsRuntime.dll' | ForEach-Object { "/r:$(Join-Path $fw $_)" }
$refs += 'Foundation', 'Data', 'Storage', 'UI', 'Media', 'Graphics', 'Globalization' | ForEach-Object { "/r:$(Join-Path $wm "Windows.$_.winmd")" }
& (Join-Path $fw 'csc.exe') /nologo /codepage:65001 /platform:x64 $refs "/out:$exe" (Join-Path $PSScriptRoot 'KonyvOcr.cs')
if ($LASTEXITCODE -ne 0) { throw 'A fordítás nem sikerült.' }
foreach ($b in Get-ChildItem -LiteralPath $books -Filter *.pdf) {
  $txt = Join-Path $out ($b.BaseName + '.txt')
  if (Test-Path -LiteralPath $txt) { Write-Host "Megvan: $($b.Name)"; continue }
  Write-Host "Felismerés: $($b.Name) …"
  & $exe $b.FullName $txt 1 99999
}
Write-Host 'Kész.'
