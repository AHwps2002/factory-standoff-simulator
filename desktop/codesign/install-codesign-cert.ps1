param(
  [string]$Subject = 'CN=Factory Standoff Simulator, O=AHwps2002',
  [string]$Thumbprint = '335E96161530A7916D06A36EEA53F59ABC315A57'
)

$ErrorActionPreference = 'Stop'
$cert = $null
if ($Thumbprint) {
  $cert = Get-ChildItem 'Cert:\CurrentUser\My' -CodeSigningCert -ErrorAction SilentlyContinue |
    Where-Object { $_.Thumbprint -eq $Thumbprint } |
    Select-Object -First 1
}
if (-not $cert) {
  $cert = Get-ChildItem 'Cert:\CurrentUser\My' -CodeSigningCert -ErrorAction SilentlyContinue |
    Where-Object { $_.Subject -eq $Subject -and $_.HasPrivateKey } |
    Sort-Object NotAfter -Descending |
    Select-Object -First 1
}
if (-not $cert) {
  $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject $Subject `
    -FriendlyName 'Factory Standoff Simulator Code Signing' `
    -CertStoreLocation 'Cert:\CurrentUser\My' `
    -NotAfter (Get-Date).AddYears(5) `
    -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyExportPolicy Exportable
  Write-Host "Created code-signing certificate $($cert.Thumbprint)"
}

$cerPath = Join-Path $PSScriptRoot 'FactoryStandoffSimulator.cer'
Export-Certificate -Cert $cert -FilePath $cerPath -Type CERT | Out-Null
& certutil.exe -user -addstore -f Root $cerPath | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to trust the publisher certificate in CurrentUser\\Root.' }
& certutil.exe -user -addstore -f TrustedPublisher $cerPath | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to trust the publisher certificate in CurrentUser\\TrustedPublisher.' }

Write-Host "Publisher certificate installed for the current user."
Write-Host "Thumbprint: $($cert.Thumbprint)"
Write-Host "Public certificate: $cerPath"
