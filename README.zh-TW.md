> 🌐 [English](README.md) | **繁體中文**

# Rust File Manager — 官方獨立外掛套件庫 (`rfm-plugins`)

專為 [Rust File Manager](https://github.com/twasa/rust_file_manager) 打造的沙盒化外部預覽外掛（採用 `rfm-plugin/v1` 通訊協定）。每個外掛皆擁有獨立版本號、獨立更新日誌與跨平台 `.zip` 發佈產物，無需更新主程式即可安裝或升級。

## 現有外掛清單

| 外掛名稱 | ID | 支援格式 | 發版 Tag 格式 |
| :--- | :--- | :--- | :--- |
| **Office & OpenOffice 預覽器** ([`plugins/office/`](plugins/office/)) | `rfm.preview.office` | `.docx`、`.xlsx`、`.xls`、`.xlsb`、`.ods`、`.sxc`、`.pptx`、`.odt`、`.odp`、`.sxw`、`.sxi`（視覺預覽）＋ `.doc`、`.ppt`（舊版 OLE2 純文字提取預覽） | `office-v<X.Y.Z>` |

## 安裝方式

1. 從 [GitHub Releases](https://github.com/twasa/rfm-plugins/releases) 下載對應外掛的 `.zip`（例如 `rfm-plugin-office_0.1.0.zip`，Windows / macOS / Linux 三平台通用）。
2. 在 Rust File Manager 開啟 **設定 → 獨立外掛**，點擊 **外掛目錄**。
3. 將壓縮檔解壓至該目錄，確認路徑為 `<plugins_dir>/<plugin-id>/plugin.json`。
4. 點擊 **重新掃描外掛** 即可立即生效，無需重啟或更新主程式。

## 本地開發與測試

```bash
npm install
npm run typecheck
npm test
npm run build:office
npm run package:office
```

一鍵部署至本機 Rust File Manager 外掛目錄測試：

```bash
npm run deploy:office
```

## 安全隔離架構

本專案所有外掛皆為純靜態前端產物（HTML/JS/CSS），由 Rust File Manager 透過 `rfm-plugin://` 自訂協定載入於 `<iframe sandbox="allow-scripts">` 沙盒中，禁止對外網路存取與直接呼叫 Tauri IPC。

## 單一外掛獨立發版流程

各外掛版本號彼此獨立：

1. 更新 `plugins/<slug>/package.json`、`plugins/<slug>/plugin.json` 版號與 `plugins/<slug>/CHANGELOG.md`。
2. 透過 Pull Request 合併至 `main`。
3. 推送 `<slug>-v<X.Y.Z>`（例如 `office-v0.1.0`），`.github/workflows/release.yml` 即自動打包並發佈 `rfm-plugin-<slug>_<ver>.zip` 與 `SHA256SUMS.txt`。
