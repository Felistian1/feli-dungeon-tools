# Feli's Dungeon Tools.exe elkészítése (nem kell hozzá semmit telepíteni: a Windows beépített C# fordítóját használja).
# Futtatás:  powershell -ExecutionPolicy Bypass -File launcher\build.ps1
# Az exe a program fő mappájába kerül (az index.html mellé), és onnan kell indítani.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Split-Path $here -Parent
$ico = Join-Path $here 'app.ico'
$out = Join-Path $root "Feli's Dungeon Tools.exe"

# ---------- ikon a logóból: pergamen-színű érme sárgaréz gyűrűvel, rajta az üst (sötét tálcán is látszik) ----------
Add-Type -AssemblyName System.Drawing
$logo = [System.Drawing.Image]::FromFile((Join-Path $root 'feli-logo.png'))
$sizes = 16, 20, 24, 32, 40, 48, 64, 128, 256
$pngs = @()
foreach ($s in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $ring = [Math]::Max(1.0, $s * 0.045)
  $rect = New-Object System.Drawing.RectangleF ($ring / 2), ($ring / 2), ($s - $ring), ($s - $ring)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddEllipse($rect)
  $brush = New-Object System.Drawing.Drawing2D.PathGradientBrush $path
  $brush.CenterPoint = New-Object System.Drawing.PointF ($s * 0.5), ($s * 0.38)
  $brush.CenterColor = [System.Drawing.Color]::FromArgb(255, 251, 243, 226)
  $brush.SurroundColors = @([System.Drawing.Color]::FromArgb(255, 196, 164, 106))
  $g.FillEllipse($brush, $rect)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 160, 120, 58)), $ring
  $g.DrawEllipse($pen, $rect)
  $inner = $s * 0.74
  $g.DrawImage($logo, (New-Object System.Drawing.RectangleF (($s - $inner) / 2), (($s - $inner) / 2 + $s * 0.02), $inner, $inner))
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngs += , $ms.ToArray()
  $g.Dispose(); $bmp.Dispose(); $brush.Dispose(); $pen.Dispose(); $path.Dispose(); $ms.Dispose()
}
$logo.Dispose()
# ICO fájl: fejléc + bejegyzések + PNG adatok
$fs = [System.IO.File]::Create($ico)
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $d = $pngs[$i]
  $b = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([byte]$b); $bw.Write([byte]$b); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$d.Length); $bw.Write([UInt32]$offset)
  $offset += $d.Length
}
foreach ($d in $pngs) { $bw.Write($d) }
$bw.Close()
Write-Host "Ikon kész: $ico"
# Ugyanez az érmés kép a böngésző-ablak ikonjának is (favicon): sötét tálcán is jól látszik
[IO.File]::WriteAllBytes((Join-Path $root 'feli-icon.png'), $pngs[[array]::IndexOf($sizes, 256)])
Write-Host "Ablakikon kész: $(Join-Path $root 'feli-icon.png')"

# ---------- fordítás ----------
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'Nem találom a .NET Framework C# fordítóját (csc.exe).' }
# Ha a program épp fut, az exe zárolt: félretesszük (átnevezni szabad), az új exe a következő indításkor lép életbe,
# és az a régit magától törli.
if (Test-Path -LiteralPath $out) {
  try { [IO.File]::Open($out, 'Open', 'ReadWrite', 'None').Close() }
  catch {
    $old = Join-Path $here 'regi-exe.bak'   # nem .exe, hogy véletlenül se lehessen a régit elindítani
    try { Remove-Item -LiteralPath $old -Force -ErrorAction Stop } catch { }
    Move-Item -LiteralPath $out -Destination $old
    Write-Host 'A futó exe félretéve (launcher\regi-exe.bak); az új a következő indításkor él.'
  }
}
# a Windows beépített PDF-motorja (Konyvek.cs) a rendszer saját leíróiból
$fw = Split-Path $csc -Parent
$wm = Join-Path $env:WINDIR 'System32\WinMetadata'
$winrt = 'System.Runtime.dll', 'System.Runtime.InteropServices.WindowsRuntime.dll', 'System.Runtime.WindowsRuntime.dll' | ForEach-Object { "/r:$(Join-Path $fw $_)" }
$winrt += 'Windows.Foundation.winmd', 'Windows.Data.winmd', 'Windows.Storage.winmd', 'Windows.UI.winmd', 'Windows.Media.winmd', 'Windows.Graphics.winmd', 'Windows.Globalization.winmd' | ForEach-Object { "/r:$(Join-Path $wm $_)" }
& $csc /nologo /codepage:65001 /target:winexe /optimize+ /platform:anycpu "/win32icon:$ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Management.dll $winrt "/out:$out" (Join-Path $here 'FelisDungeonTools.cs') (Join-Path $here 'Konyvek.cs') (Join-Path $here 'KonyvSorok.cs')
if ($LASTEXITCODE -ne 0) { throw "A fordítás nem sikerült (kód: $LASTEXITCODE)." }
Write-Host "Kész: $out"
