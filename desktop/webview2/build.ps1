param(
  [string]$Version,
  [switch]$SkipSign
)

$ErrorActionPreference = 'Stop'
$webviewDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$desktopDir = Split-Path -Parent $webviewDir
$projectDir = Split-Path -Parent $desktopDir
if (-not $Version) {
  $package = Get-Content -Raw (Join-Path $desktopDir 'package.json') | ConvertFrom-Json
  $Version = $package.version
}

$sdkVersion = '1.0.4443.33'
$packageDir = Join-Path $webviewDir ("packages\Microsoft.Web.WebView2.{0}" -f $sdkVersion)
$nupkg = Join-Path $webviewDir ("packages\Microsoft.Web.WebView2.{0}.nupkg" -f $sdkVersion)
$zipPackage = Join-Path $webviewDir ("packages\Microsoft.Web.WebView2.{0}.zip" -f $sdkVersion)
$coreDll = Join-Path $packageDir 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$winFormsDll = Join-Path $packageDir 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
$loaderDll = Join-Path $packageDir 'runtimes\win-x64\native\WebView2Loader.dll'

New-Item -ItemType Directory -Force -Path (Join-Path $webviewDir 'packages') | Out-Null
if (-not (Test-Path -LiteralPath $coreDll)) {
  Write-Host "Downloading WebView2 SDK $sdkVersion ..."
  Invoke-WebRequest -Uri ("https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{0}/microsoft.web.webview2.{0}.nupkg" -f $sdkVersion) -OutFile $nupkg -UseBasicParsing -TimeoutSec 300
  Copy-Item -LiteralPath $nupkg -Destination $zipPackage -Force
  if (Test-Path -LiteralPath $packageDir) {
    Remove-Item -LiteralPath $packageDir -Recurse -Force
  }
  Expand-Archive -LiteralPath $zipPackage -DestinationPath $packageDir -Force
}
if (-not (Test-Path -LiteralPath $coreDll) -or -not (Test-Path -LiteralPath $winFormsDll) -or -not (Test-Path -LiteralPath $loaderDll)) {
  throw 'WebView2 SDK files are missing. Delete desktop/webview2/packages and retry.'
}

$outDir = Join-Path $webviewDir 'dist\Factory Standoff Simulator'
$webDir = Join-Path $outDir 'web'
if (Test-Path -LiteralPath $outDir) {
  Remove-Item -LiteralPath $outDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $webDir | Out-Null

$prototypeDir = Join-Path $projectDir 'prototype'
foreach ($file in @('index.html', 'styles.css', 'engine.js', 'story.js', 'app.js', 'i18n.js', 'i18n-data.js')) {
  Copy-Item -LiteralPath (Join-Path $prototypeDir $file) -Destination (Join-Path $webDir $file) -Force
}
Copy-Item -LiteralPath (Join-Path $prototypeDir 'vendor') -Destination (Join-Path $webDir 'vendor') -Recurse -Force
if (Test-Path -LiteralPath (Join-Path $prototypeDir 'maps')) {
  Copy-Item -LiteralPath (Join-Path $prototypeDir 'maps') -Destination (Join-Path $webDir 'maps') -Recurse -Force
}

Copy-Item -LiteralPath $coreDll -Destination (Join-Path $outDir 'Microsoft.Web.WebView2.Core.dll') -Force
Copy-Item -LiteralPath $winFormsDll -Destination (Join-Path $outDir 'Microsoft.Web.WebView2.WinForms.dll') -Force
Copy-Item -LiteralPath $loaderDll -Destination (Join-Path $outDir 'WebView2Loader.dll') -Force
Copy-Item -LiteralPath (Join-Path $desktopDir 'assets\icon.ico') -Destination (Join-Path $outDir 'icon.ico') -Force
Copy-Item -LiteralPath (Join-Path $webviewDir 'app.config') -Destination (Join-Path $outDir 'Factory Standoff Simulator.exe.config') -Force
Copy-Item -LiteralPath (Join-Path $webviewDir 'README.txt') -Destination (Join-Path $outDir 'README.txt') -Force
Copy-Item -LiteralPath (Join-Path $webviewDir 'Unblock-FactoryStandoff.ps1') -Destination (Join-Path $outDir 'Unblock-FactoryStandoff.ps1') -Force

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $csc)) {
  throw 'C# compiler not found. Install .NET Framework 4.8.'
}

$exe = Join-Path $outDir 'Factory Standoff Simulator.exe'
$args = @(
  '/nologo',
  '/target:winexe',
  '/platform:x64',
  '/optimize+',
  ("/out:{0}" -f $exe),
  ("/win32icon:{0}" -f (Join-Path $desktopDir 'assets\icon.ico')),
  ("/win32manifest:{0}" -f (Join-Path $webviewDir 'app.manifest')),
  '/reference:System.dll',
  '/reference:System.Core.dll',
  '/reference:System.Windows.Forms.dll',
  '/reference:System.Drawing.dll',
  ("/reference:{0}" -f $coreDll),
  ("/reference:{0}" -f $winFormsDll),
  (Join-Path $webviewDir 'Program.cs')
)
& $csc @args
if ($LASTEXITCODE -ne 0) {
  throw "C# compilation failed with exit code $LASTEXITCODE"
}

$signature = $null
if (-not $SkipSign) {
  & (Join-Path $webviewDir 'sign.ps1') -FilePath $exe
  $signature = Get-AuthenticodeSignature -LiteralPath $exe
  if (-not $signature -or $signature.Status -ne 'Valid') {
    throw 'The executable signature is not valid.'
  }
}

$certFile = Join-Path $desktopDir 'codesign\FactoryStandoffSimulator.cer'
$installCertScript = Join-Path $desktopDir 'codesign\Install-PublisherCertificate.ps1'
if (Test-Path -LiteralPath $certFile) {
  Copy-Item -LiteralPath $certFile -Destination (Join-Path $outDir 'FactoryStandoffSimulator.cer') -Force
}
if (Test-Path -LiteralPath $installCertScript) {
  Copy-Item -LiteralPath $installCertScript -Destination (Join-Path $outDir 'Install-PublisherCertificate.ps1') -Force
}

$signatureLine = if ($signature) {
  "Signature: Valid ($($signature.SignerCertificate.Subject))"
} else {
  'Signature: skipped'
}
@"
Factory Standoff Simulator $Version
Windows x64 / .NET Framework 4.8 + WebView2

Renderer files: web\
WebView2 SDK: $sdkVersion
Build date: $([DateTime]::UtcNow.ToString('o'))
$signatureLine
"@ | Set-Content -Encoding utf8 (Join-Path $outDir 'BUILD_INFO.txt')

$zip = Join-Path $webviewDir ("dist\Factory-Standoff-Simulator-{0}-win32-x64.zip" -f $Version)
if (Test-Path -LiteralPath $zip) {
  Remove-Item -LiteralPath $zip -Force
}
Compress-Archive -LiteralPath $outDir -DestinationPath $zip -CompressionLevel Optimal

Write-Host "Built: $exe"
Write-Host "Zip:   $zip"
