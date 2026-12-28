param(
  [Parameter(Mandatory = $true)]
  [string]$FilePath,
  [string]$Thumbprint = '335E96161530A7916D06A36EEA53F59ABC315A57'
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $FilePath)) {
  throw "File not found: $FilePath"
}

$cert = $null
if ($Thumbprint) {
  $cert = Get-ChildItem 'Cert:\CurrentUser\My' -CodeSigningCert -ErrorAction SilentlyContinue |
    Where-Object { $_.Thumbprint -eq $Thumbprint } |
    Select-Object -First 1
}
if (-not $cert) {
  $cert = Get-ChildItem 'Cert:\CurrentUser\My' -CodeSigningCert -ErrorAction SilentlyContinue |
    Where-Object { $_.HasPrivateKey -and $_.Subject -like '*Factory Standoff Simulator*' } |
    Sort-Object NotAfter -Descending |
    Select-Object -First 1
}
if (-not $cert) {
  throw 'Code-signing certificate not found. Run desktop/codesign/install-codesign-cert.ps1 first.'
}

$result = $null
try {
  $result = Set-AuthenticodeSignature -FilePath $FilePath -Certificate $cert -HashAlgorithm SHA256 `
    -TimestampServer 'http://timestamp.digicert.com' -ErrorAction Stop
} catch {
  Write-Warning "Timestamp server failed; signing without a timestamp: $($_.Exception.Message)"
  $result = Set-AuthenticodeSignature -FilePath $FilePath -Certificate $cert -HashAlgorithm SHA256 -ErrorAction Stop
}
if ($result.Status -ne 'Valid') {
  throw "Signature verification failed: $($result.Status) - $($result.StatusMessage)"
}
Write-Host "Signed:    $FilePath"
Write-Host "Publisher: $($result.SignerCertificate.Subject)"
