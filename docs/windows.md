# OpenSide for Windows

OpenSide's Windows desktop edition includes Chromium and the application. You do not need Node.js, a separate browser, or developer tools to install it.

## Install on your laptop

1. Download `OpenSide-0.1.1-Windows-Setup.exe` from the [v0.1.1 release](https://github.com/haskellcameron/openside-browser/releases/tag/v0.1.1).
2. Run the setup program and choose an installation folder. The installer is configured for your Windows account and does not require an administrator installation.
3. Launch **OpenSide** from the desktop shortcut or Start menu.
4. Open **Settings** and configure a tool-capable local model or compatible API provider. No model is bundled; regular browsing works without one.

The setup program includes Intel/AMD x64 and ARM64 builds and selects the architecture automatically. This is a 64-bit desktop release; 32-bit Windows is not supported.

The alpha is unsigned. Windows may show an unverified-publisher warning. The release page includes SHA-256 checksums so you can verify the downloaded file. No changes to Windows security settings are required by the installer.

For a local model, install Ollama for Windows separately, add a tool-capable model, and select its model name with the base URL `http://127.0.0.1:11434/v1`. For a remote provider, enter its HTTPS base URL, model name, and API key in OpenSide Settings. Browser sessions are separate from Chrome/Edge; sign in to sites manually.

## Portable alternative

Download the ZIP matching **Settings → System → About → System type**:

- `OpenSide-0.1.1-windows-x64.zip` for Intel/AMD x64 laptops.
- `OpenSide-0.1.1-windows-arm64.zip` for ARM64/Snapdragon laptops.

Extract the entire ZIP before opening `OpenSide.exe`. Keep the DLLs, resources, and other files beside it. The ZIP avoids an installation, but it uses the same per-user data directory as the installed app; do not run both copies at once.

## Data and shortcuts

Data is stored in `%APPDATA%\openside`, including tabs, memory, and task history. Provider keys use Windows' OS-backed encryption when available. Local automation uses a named pipe with a per-launch bearer token. Uninstalling the application preserves the data directory.

Shortcuts use **Ctrl** on Windows: `Ctrl+T` for a new tab, `Ctrl+L` for the address bar, and `Ctrl+E` for the agent panel. The installed application has the same functionality and alpha limitations described in the [feature matrix](features.md).

## Build from source

With Node.js 22 or later:

```powershell
npm ci
npm run check
npm test
npm run dist:win
```

The build creates the universal NSIS setup program and two portable ZIPs in `release/`. Native Windows installation and laptop runtime checks should be distinguished from cross-platform packaging checks; consult [verification](verification.md) for the evidence collected for this release.
