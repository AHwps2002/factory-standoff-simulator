# Factory Standoff Simulator Desktop

Windows desktop wrapper for the standalone prototype. It uses a small .NET Framework 4.8 WinForms host and the system Microsoft Edge WebView2 runtime. It does not require Node.js, Python, a local web server, or a bundled Chromium.

## Requirements

- Windows 10/11 x64
- .NET Framework 4.8 (included with Windows 10 1903+ and Windows 11)
- Microsoft Edge WebView2 Runtime (included with Windows 11 and generally installed with Edge on Windows 10)
- PowerShell only for rebuilding

## Run the built app

Open:

`webview2/dist/Factory Standoff Simulator/Factory Standoff Simulator.exe`

The distribution zip is:

`webview2/dist/Factory-Standoff-Simulator-0.23.0-win32-x64.zip`

The executable is currently unsigned. Windows SmartScreen may show a warning until a code-signing certificate is configured.

## Build

```powershell
cd desktop
powershell -NoProfile -ExecutionPolicy Bypass -File webview2/build.ps1
```

The build script:

1. Copies the web prototype into the app's `web/` folder.
2. Downloads the WebView2 SDK into `webview2/packages/` if needed.
3. Compiles the WinForms host with the .NET Framework C# compiler.
4. Writes the unpacked app and a portable zip under `webview2/dist/`.

If the WebView2 SDK download is blocked, download `Microsoft.Web.WebView2` 1.0.4443.33 from NuGet and place the extracted package at `desktop/webview2/packages/Microsoft.Web.WebView2.1.0.4443.33/`.

## How the wrapper works

- Loads the web prototype from a local virtual host (`https://app.local/index.html?desktop=1`).
- Stores WebView2 data under `%LOCALAPPDATA%\Factory Standoff Simulator\WebView2`; if that location is unavailable, it falls back to a `userdata/` folder beside the executable or the temp folder.
- Routes JSON exports (maps and battle reports) through a native Save dialog using a chunked WebMessage bridge, independent of WebView2 download permissions. The default save location is the Downloads folder.
- Includes the embedded Chinese/English language selector and offline translation data.
- Opens external links in the system browser.
- Keeps map saves in the WebView2 profile, so the desktop app retains locally saved maps between runs.
- Copies invite links as the public web URL because the app is a desktop shell, not a local file URL. Web players can join rooms hosted by the desktop app.

## Smoke test

```powershell
$exe = '.\webview2\dist\Factory Standoff Simulator\Factory Standoff Simulator.exe'
$out = '.\webview2\dist\smoke-result.json'
Start-Process -FilePath $exe -ArgumentList '--smoke-test', "--smoke-out=$out"
```

The app writes a JSON result containing the loaded title, engine availability, scenario, and deployment stage.

## Steam

For SteamPipe, upload the unpacked `Factory Standoff Simulator` folder as a Windows depot. Include the WebView2 Runtime as a prerequisite for Windows 10 machines that do not already have it. For a paid release, add Steamworks integration on top of this wrapper (achievements, Steam Cloud, lobby/P2P networking, optional Workshop maps).
