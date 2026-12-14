import * as XLSX from "xlsx";
import type { OfficeStrings } from "../i18n";

const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const MAX_EXTRACTED_CHARS = 120_000;

function hasOle2Magic(bytes: Uint8Array): boolean {
  if (bytes.length < OLE2_MAGIC.length) return false;
  for (let i = 0; i < OLE2_MAGIC.length; i++) {
    if (bytes[i] !== OLE2_MAGIC[i]) return false;
  }
  return true;
}

function isReadableCharCode(code: number): boolean {
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0x00a0 && code <= 0x024f) return true;
  // CJK Unified Ideographs, Hiragana, Katakana, Hangul, CJK punctuation
  if (code >= 0x3000 && code <= 0x9fff) return true;
  if (code >= 0xac00 && code <= 0xd7af) return true;
  if (code >= 0xff00 && code <= 0xffef) return true;
  return false;
}

function extractPptRecordText(stream: Uint8Array): string {
  const chunks: string[] = [];
  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  let offset = 0;
  let totalChars = 0;

  while (offset + 8 <= stream.length && totalChars < MAX_EXTRACTED_CHARS) {
    const recVerAndInst = view.getUint16(offset, true);
    const recVer = recVerAndInst & 0x0f;
    const recType = view.getUint16(offset + 2, true);
    const recLen = view.getUint32(offset + 4, true);

    if (recVer === 0x0f) {
      // Container record: step into its children
      offset += 8;
      continue;
    }

    const payloadStart = offset + 8;
    const payloadEnd = payloadStart + recLen;
    if (payloadEnd > stream.length) {
      break;
    }

    if (recType === 0x0fa0 && recLen >= 2) {
      // TextCharsAtom (UTF-16LE)
      const decoder = new TextDecoder("utf-16le", { fatal: false });
      const text = decoder
        .decode(stream.subarray(payloadStart, payloadEnd))
        .replace(/\r/g, "\n")
        .trim();
      if (text) {
        chunks.push(text);
        totalChars += text.length;
      }
    } else if (recType === 0x0fa8 && recLen >= 1) {
      // TextBytesAtom (Latin-1)
      let text = "";
      for (let i = payloadStart; i < payloadEnd; i++) {
        const ch = stream[i];
        text += ch === 0x0d ? "\n" : String.fromCharCode(ch);
      }
      const trimmed = text.trim();
      if (trimmed) {
        chunks.push(trimmed);
        totalChars += trimmed.length;
      }
    }

    offset = payloadEnd;
  }

  return chunks.join("\n\n");
}

function extractReadableRunsFromBinary(stream: Uint8Array): string {
  const utf16Lines: string[] = [];
  let current = "";
  let totalChars = 0;

  // Scan UTF-16LE runs (standard Word 97-2003 Unicode text)
  for (let i = 0; i + 1 < stream.length && totalChars < MAX_EXTRACTED_CHARS; i += 2) {
    const code = stream[i] | (stream[i + 1] << 8);
    if (isReadableCharCode(code)) {
      current += code === 0x0d ? "\n" : String.fromCharCode(code);
    } else {
      const cleaned = current.replace(/\n{3,}/g, "\n\n").trim();
      if (cleaned.length >= 4 && !/^(Normal|Heading|Default Paragraph|Times New Roman|Calibri|MS WordDoc)$/i.test(cleaned)) {
        utf16Lines.push(cleaned);
        totalChars += cleaned.length;
      }
      current = "";
    }
  }
  if (current.trim().length >= 4) {
    utf16Lines.push(current.trim());
  }

  if (utf16Lines.length > 0) {
    return utf16Lines.join("\n\n");
  }

  // Fallback: ASCII runs (older ANSI Word documents)
  const asciiLines: string[] = [];
  let asciiBuf = "";
  for (let i = 0; i < stream.length && totalChars < MAX_EXTRACTED_CHARS; i++) {
    const b = stream[i];
    if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) {
      asciiBuf += b === 0x0d ? "\n" : String.fromCharCode(b);
    } else {
      const cleaned = asciiBuf.trim();
      if (cleaned.length >= 6) {
        asciiLines.push(cleaned);
        totalChars += cleaned.length;
      }
      asciiBuf = "";
    }
  }
  if (asciiBuf.trim().length >= 6) {
    asciiLines.push(asciiBuf.trim());
  }
  return asciiLines.join("\n\n");
}

export function extractLegacyOleText(buffer: ArrayBuffer, ext: "doc" | "ppt"): string {
  const bytes = new Uint8Array(buffer);
  if (!hasOle2Magic(bytes)) {
    // Some .doc files are actually RTF or plain text saved with .doc extension
    const head = new TextDecoder("utf-8", { fatal: false }).decode(
      bytes.subarray(0, Math.min(bytes.length, 64))
    );
    if (head.startsWith("{\\rtf")) {
      const full = new TextDecoder("utf-8", { fatal: false }).decode(
        bytes.subarray(0, Math.min(bytes.length, MAX_EXTRACTED_CHARS))
      );
      return full
        .replace(/\\[a-z]+\d*\s?/gi, " ")
        .replace(/[{}]/g, "")
        .replace(/\s+\n/g, "\n")
        .trim();
    }
    return "";
  }

  const cfb = XLSX.CFB.read(bytes, { type: "array" });

  if (ext === "ppt") {
    const pptEntry = XLSX.CFB.find(cfb, "PowerPoint Document");
    if (pptEntry && pptEntry.content) {
      const stream = new Uint8Array(pptEntry.content as Uint8Array);
      const parsed = extractPptRecordText(stream);
      if (parsed) return parsed;
    }
  } else {
    const wordEntry = XLSX.CFB.find(cfb, "WordDocument");
    if (wordEntry && wordEntry.content) {
      const stream = new Uint8Array(wordEntry.content as Uint8Array);
      const parsed = extractReadableRunsFromBinary(stream);
      if (parsed) return parsed;
    }
  }

  return "";
}

export function renderLegacyOle(
  buffer: ArrayBuffer,
  ext: "doc" | "ppt",
  contentEl: HTMLElement,
  strings: OfficeStrings
): { summary: string } {
  const banner = document.createElement("div");
  banner.className = "office-banner";
  banner.textContent = strings.legacyBanner(ext);
  contentEl.appendChild(banner);

  const text = extractLegacyOleText(buffer, ext);
  if (!text) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = strings.legacyNoText;
    contentEl.appendChild(empty);
  } else {
    const pre = document.createElement("div");
    pre.className = "legacy-text";
    pre.textContent = text;
    contentEl.appendChild(pre);
  }

  return {
    summary: strings.docSummary(`Legacy ${ext.toUpperCase()}`),
  };
}
