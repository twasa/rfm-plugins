# Changelog — Office & OpenOffice Previewer (`rfm.preview.office`)

All notable changes to this plugin will be documented in this file.

## [0.1.0] - 2026-12-14

### Added
- Initial standalone `rfm-plugin/v1` sandboxed preview plugin for Microsoft Office and OpenOffice/LibreOffice files:
  - **Spreadsheets (`.xlsx`, `.xls`, `.xlsb`, `.ods`, `.sxc`)**: multi-sheet tabs, paginated row rendering (300 rows per page), and XSS-safe DOM table output.
  - **Word (`.docx`)**: full layout, tables, and embedded images via `docx-preview`.
  - **PowerPoint (`.pptx`)**: ordered slide cards with text, tables, and embedded images.
  - **OpenOffice / LibreOffice Documents & Slides (`.odt`, `.odp`, `.sxw`, `.sxi`)**: native ODF `content.xml` parsing with headings, paragraphs, lists, tables, slide cards, and embedded images.
  - **Legacy Binary Formats (`.doc`, `.ppt`)**: fast OLE2/CFB text extraction preview with one-click system default open action.
  - Live dark/light theme and `en` / `zh-TW` localization synced from the Rust File Manager host.
