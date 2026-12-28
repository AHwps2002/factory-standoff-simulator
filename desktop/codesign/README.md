# Code signing

`FactoryStandoffSimulator.cer` is the public certificate used to sign the Windows desktop executable.

The private key is kept in the current user's certificate store (`Cert:\CurrentUser\My`) and is **not** stored in this repository. The certificate is self-signed, so it is not a publicly trusted CA certificate. Machines that want to see the publisher as `Factory Standoff Simulator` must install the public certificate.

## Trust this publisher on the current user

```powershell
powershell -ExecutionPolicy Bypass -File .\Install-PublisherCertificate.ps1
```

This adds the public certificate to `CurrentUser\Root` and `CurrentUser\TrustedPublisher`. It does not require administrator rights.

## Rebuild and sign

```powershell
powershell -ExecutionPolicy Bypass -File ..\webview2\build.ps1
```

The build script calls `..\webview2\sign.ps1` after compiling the executable and before creating the ZIP.

If the private key is missing on a new machine, run `install-codesign-cert.ps1` to create a new self-signed certificate and trust it. A new certificate creates a new publisher identity, so existing release signatures remain tied to the old certificate.

For public distribution without any publisher warning, replace this self-signed certificate with a publicly trusted code-signing certificate (or a trusted signing service) and update the thumbprint in `sign.ps1`.
