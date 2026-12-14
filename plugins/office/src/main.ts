import "./styles.css";
import {
  mountRfmPlugin,
  type RfmLanguage,
  type RfmPluginHostBridge,
  type RfmRenderPayload,
} from "@rfm-plugins/sdk";
import { getOfficeStrings } from "./i18n";
import { renderSpreadsheet } from "./renderers/spreadsheet";
import { renderDocx } from "./renderers/docx";
import { renderPptx } from "./renderers/pptx";
import { renderOdfDocument } from "./renderers/odf";
import { renderLegacyOle } from "./renderers/legacyOle";

const SPREADSHEET_EXTS = new Set(["xlsx", "xls", "xlsb", "ods", "sxc"]);
const ODF_DOC_EXTS = new Set(["odt", "odp", "sxw", "sxi"]);

let lastPayload: RfmRenderPayload | null = null;
let lastHost: RfmPluginHostBridge | null = null;

export async function renderOfficePayload(
  container: HTMLElement,
  payload: RfmRenderPayload,
  host: RfmPluginHostBridge,
  languageOverride?: RfmLanguage
): Promise<void> {
  const strings = getOfficeStrings(languageOverride ?? payload.language);
  const ext = (payload.file.extension || "").toLowerCase().replace(/^\./, "");

  container.replaceChildren();

  const root = document.createElement("div");
  root.className = "office-root";

  const toolbar = document.createElement("header");
  toolbar.className = "office-toolbar";

  const left = document.createElement("div");
  left.className = "office-toolbar-left";

  const badge = document.createElement("span");
  badge.className = "office-badge";
  badge.textContent = ext || "OFFICE";

  const meta = document.createElement("span");
  meta.className = "office-meta";
  meta.textContent = payload.file.name;

  left.appendChild(badge);
  left.appendChild(meta);

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "office-btn";
  openBtn.textContent = strings.openExternal;
  openBtn.addEventListener("click", () => host.openExternal());

  toolbar.appendChild(left);
  toolbar.appendChild(openBtn);

  const content = document.createElement("main");
  content.className = "office-content";

  root.appendChild(toolbar);
  root.appendChild(content);
  container.appendChild(root);

  let summary = "";

  if (SPREADSHEET_EXTS.has(ext)) {
    const res = renderSpreadsheet(payload.buffer, root, content, strings);
    summary = res.summary;
  } else if (ext === "docx") {
    const res = await renderDocx(payload.buffer, content, strings);
    summary = res.summary;
  } else if (ext === "pptx") {
    const res = await renderPptx(payload.buffer, content, strings);
    summary = res.summary;
  } else if (ODF_DOC_EXTS.has(ext)) {
    const res = await renderOdfDocument(payload.buffer, ext, content, strings);
    summary = res.summary;
  } else if (ext === "doc" || ext === "ppt") {
    const res = renderLegacyOle(payload.buffer, ext, content, strings);
    summary = res.summary;
  } else {
    throw new Error(strings.unsupportedFormat(ext));
  }

  if (summary) {
    meta.textContent = `${payload.file.name} • ${summary}`;
  }
}

const appRoot = document.getElementById("app");
if (appRoot) {
  mountRfmPlugin({
    async onRender(payload, host) {
      lastPayload = payload;
      lastHost = host;
      await renderOfficePayload(appRoot, payload, host);
    },
    onThemeChange(_theme, language) {
      if (lastPayload && lastHost) {
        // Re-render lightweight chrome with updated language
        renderOfficePayload(appRoot, lastPayload, lastHost, language).catch(
          () => {}
        );
      }
    },
  });
}
