$ErrorActionPreference = 'Stop'
$cerPath = Join-Path $PSScriptRoot 'FactoryStandoffSimulator.cer'
if (-not (Test-Path -LiteralPath $cerPath)) {
  throw "Missing public certificate: $cerPath"
}
& certutil.exe -user -addstore -f Root $cerPath | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to trust the publisher certificate in CurrentUser\\Root.' }
& certutil.exe -user -addstore -f TrustedPublisher $cerPath | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to trust the publisher certificate in CurrentUser\\TrustedPublisher.' }
Write-Host 'Factory Standoff Simulator publisher certificate installed for the current user.'
Write-Host 'Restart the game if it was already open.'
