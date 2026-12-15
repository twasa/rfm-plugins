> 🌐 **English** | [繁體中文](README.zh-TW.md)

# Rust File Manager — Official External Plugins (`rfm-plugins`)

Standalone, sandboxed preview plugins for [Rust File Manager](https://github.com/twasa/rust_file_manager) built on the `rfm-plugin/v1` protocol. Each plugin has its own independent version, changelog, and cross-platform `.zip` release artifact — installable and upgradeable without rebuilding the host application.

## Available Plugins

| Plugin | ID | Supported Formats | Versioning Tag |
| :--- | :--- | :--- | :--- |
| **Office & OpenOffice Previewer** ([`plugins/office/`](plugins/office/)) | `rfm.preview.office` | `.docx`, `.xlsx`, `.xls`, `.xlsb`, `.ods`, `.sxc`, `.pptx`, `.odt`, `.odp`, `.sxw`, `.sxi` (visual preview) + `.doc`, `.ppt` (legacy OLE2 text extraction) | `office-v<X.Y.Z>` |

## Installation

### One-Click Install / Upgrade (Recommended — Rust File Manager v0.15.0+)

1. Download the plugin archive (`rfm-plugin-<slug>_<ver>.zip`) from [GitHub Releases](https://github.com/twasa/rfm-plugins/releases) (cross-platform: works on Windows, macOS, and Linux).
2. Open **Settings → Plugins** in Rust File Manager and click **Install from ZIP**.
3. Select the downloaded `.zip` (or `.rfmp`) archive. Rust File Manager automatically validates `plugin.json`, extracts the bundle into the external plugins directory, and loads it immediately — no restart or host update required.

- **Upgrading**: Run **Install from ZIP** again with a newer archive for the same plugin ID to replace and reload it in place.
- **Uninstalling**: In **Settings → Plugins**, click the uninstall (trash) icon next to any plugin marked **External** to remove its directory and unload it immediately.

### Manual Installation (v0.14.x or Offline / Scripted Setup)

1. Open **Settings → Plugins** in Rust File Manager and click **Plugins Folder**.
2. Extract the archive into that directory so you have `<plugins_dir>/<plugin-id>/plugin.json`.
3. Click **Reload External** — no restart or host update required.

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run build:office
npm run package:office
```

Deploy directly to your local Rust File Manager plugins directory:

```bash
npm run deploy:office
```

## Security Model

All plugins in this repository are pure static frontend bundles (HTML/JS/CSS) executed inside `<iframe sandbox="allow-scripts">` by the Rust File Manager `rfm-plugin://` host protocol with zero external network access and zero direct Tauri IPC access.

## Releasing a Single Plugin

Each plugin is versioned independently:

1. Bump `version` in `plugins/<slug>/package.json` and `plugins/<slug>/plugin.json`, and update `plugins/<slug>/CHANGELOG.md`.
2. Merge via Pull Request into `main`.
3. Tag and push `<slug>-v<X.Y.Z>` (for example `office-v0.1.0`) to trigger `.github/workflows/release.yml` and publish `rfm-plugin-<slug>_<ver>.zip` + `SHA256SUMS.txt`.
