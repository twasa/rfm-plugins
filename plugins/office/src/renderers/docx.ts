import { renderAsync } from "docx-preview";
import type { OfficeStrings } from "../i18n";

export async function renderDocx(
  buffer: ArrayBuffer,
  contentEl: HTMLElement,
  strings: OfficeStrings
): Promise<{ summary: string }> {
  const host = document.createElement("div");
  host.className = "docx-host";
  contentEl.appendChild(host);

  await renderAsync(buffer, host, undefined, {
    className: "docx",
    inWrapper: true,
    ignoreWidth: false,
    ignoreHeight: true,
    ignoreFonts: false,
    breakPages: true,
    useBase64URL: true,
  });

  return { summary: strings.docSummary("Word (DOCX)") };
}
