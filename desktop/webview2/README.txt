Factory Standoff Simulator 0.38.0

Run:
  Factory Standoff Simulator.exe

Publisher:
  The executable is signed by "Factory Standoff Simulator".
  On a new machine, run Install-PublisherCertificate.ps1 once to trust the
  included self-signed publisher certificate for the current user.

Requirements:
  - Windows 10 or Windows 11 (x64)
  - .NET Framework 4.8 (included with Windows 10 1903+ and Windows 11)
  - Microsoft Edge WebView2 Runtime (included with Windows 11; usually present with Edge on Windows 10)

If the app reports that WebView2 is missing, install Microsoft Edge WebView2 Runtime.

SmartScreen:
  Downloading the ZIP adds a "from the internet" mark. Windows may show
  "无法访问 Microsoft Defender SmartScreen" on the first launch, especially offline.
  The app removes the mark from all files at startup, so it should not appear again.
  To avoid even the first prompt, right-click the downloaded ZIP -> Properties ->
  Unblock before extracting, or run Unblock-FactoryStandoff.ps1 once in the extracted
  folder.

Saves:
  WebView2 data and locally saved maps are stored under:
  %LOCALAPPDATA%\Factory Standoff Simulator\WebView2

Controls:
  Mouse/keyboard; the web game's UI is unchanged.

Online:
  Desktop hosts can copy invite and spectator links. Links use the public web version so web players can join.
