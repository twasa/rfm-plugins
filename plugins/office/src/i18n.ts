import type { RfmLanguage } from "@rfm-plugins/sdk";

export interface OfficeStrings {
  openExternal: string;
  emptyDocument: string;
  emptySheet: string;
  sheetSummary: (sheets: number, rows: number) => string;
  showingRows: (shown: number, total: number) => string;
  loadMoreRows: (count: number) => string;
  slideSummary: (slides: number) => string;
  slideTitle: (index: number, total: number) => string;
  docSummary: (format: string) => string;
  legacyBanner: (ext: string) => string;
  legacyNoText: string;
  unsupportedFormat: (ext: string) => string;
  renderFailed: (detail: string) => string;
}

const EN: OfficeStrings = {
  openExternal: "Open with Default App",
  emptyDocument: "This document has no previewable content.",
  emptySheet: "This worksheet is empty.",
  sheetSummary: (sheets, rows) =>
    `${sheets} ${sheets === 1 ? "sheet" : "sheets"} • ${rows} rows`,
  showingRows: (shown, total) => `Showing ${shown} of ${total} rows`,
  loadMoreRows: (count) => `Load +${count} rows`,
  slideSummary: (slides) => `${slides} ${slides === 1 ? "slide" : "slides"}`,
  slideTitle: (index, total) => `Slide ${index} / ${total}`,
  docSummary: (format) => `${format} Document`,
  legacyBanner: (ext) =>
    `Legacy binary .${ext} format — showing extracted text preview. Open with the default app for full layout and embedded media.`,
  legacyNoText:
    "No readable text could be extracted from this legacy binary file (it may be encrypted or contain only graphics).",
  unsupportedFormat: (ext) => `Unsupported format: .${ext}`,
  renderFailed: (detail) => `Failed to render document: ${detail}`,
};

const ZH_TW: OfficeStrings = {
  openExternal: "以預設程式開啟",
  emptyDocument: "此文件沒有可預覽的內容。",
  emptySheet: "此工作表為空白。",
  sheetSummary: (sheets, rows) => `${sheets} 個工作表 • ${rows} 列`,
  showingRows: (shown, total) => `顯示前 ${shown} / ${total} 列`,
  loadMoreRows: (count) => `載入更多 +${count} 列`,
  slideSummary: (slides) => `共 ${slides} 張投影片`,
  slideTitle: (index, total) => `第 ${index} / ${total} 頁`,
  docSummary: (format) => `${format} 文件`,
  legacyBanner: (ext) =>
    `舊版二進位 .${ext} 格式 — 目前顯示快速文字提取預覽。如需完整排版與圖片請以系統預設程式開啟。`,
  legacyNoText:
    "無法從此舊版二進位檔案提取可讀文字（可能已加密或僅包含圖片）。",
  unsupportedFormat: (ext) => `不支援的格式：.${ext}`,
  renderFailed: (detail) => `文件渲染失敗：${detail}`,
};

export function getOfficeStrings(language: RfmLanguage): OfficeStrings {
  return language === "zh-TW" ? ZH_TW : EN;
}
