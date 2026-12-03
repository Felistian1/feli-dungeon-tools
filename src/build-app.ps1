# Az app.js összeállítása a src\app\ részeiből (2026-12-01 óta így épül fel).
# A VTT fő kódja témánként külön fájlokban van (src\app\01-....js … 26-....js); ezek sorrendben, bájtra pontosan
# egymás után fűzve adják a program által betöltött app.js-t. A részek NEM önálló scriptek (egy közös függvény belsejét
# alkotják), ezért közvetlenül nem tölthetők be – mindig ezzel a szkripttel kell újraépíteni.
#
# Használat a program mappájából:   powershell -ExecutionPolicy Bypass -File src\build-app.ps1
#   -Check   csak ellenőrzi, hogy az app.js megegyezik-e a részek összefűzésével (nem ír semmit)
param([switch]$Check)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$parts = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'app') -Filter '*.js' | Sort-Object Name
if (-not $parts) { throw 'Nincsenek részek a src\app mappában.' }
$ms = New-Object IO.MemoryStream
foreach ($p in $parts) { $b = [IO.File]::ReadAllBytes($p.FullName); $ms.Write($b, 0, $b.Length) }
$built = $ms.ToArray()
$target = Join-Path $root 'app.js'
$current = if (Test-Path -LiteralPath $target) { [IO.File]::ReadAllBytes($target) } else { @() }
$same = ($current.Length -eq $built.Length) -and ([Convert]::ToBase64String($current) -eq [Convert]::ToBase64String($built))
if ($Check) {
  if ($same) { "Rendben: az app.js megegyezik a $($parts.Count) rész összefűzésével." } else { "ELTÉR: az app.js nem egyezik a részekkel. Futtasd a szkriptet -Check nélkül az újraépítéshez." }
  return
}
if ($same) { "Nincs változás: az app.js már naprakész ($($parts.Count) rész, $($built.Length) bájt)."; return }
# előbb ideiglenes fájlba, hogy félbeszakadt írás ne rontsa el az app.js-t
$tmp = $target + '.tmp'
[IO.File]::WriteAllBytes($tmp, $built)
Move-Item -LiteralPath $tmp -Destination $target -Force
"Kész: app.js újraépítve $($parts.Count) részből ($($built.Length) bájt)."
