import JSZip from "jszip";
import type { OfficeStrings } from "../i18n";

function xmlLocalName(el: Element): string {
  const raw = (el.localName || el.tagName || "").toLowerCase();
  const idx = raw.indexOf(":");
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function guessImageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".bmp")) return "image/bmp";
  return "application/octet-stream";
}

async function appendOdfNode(
  node: Element,
  target: HTMLElement,
  zip: JSZip
): Promise<void> {
  const local = xmlLocalName(node);

  if (local === "h") {
    const levelRaw = Number(node.getAttribute("text:outline-level") || "2");
    const level = Math.min(Math.max(Number.isFinite(levelRaw) ? levelRaw : 2, 1), 4);
    const heading = document.createElement(`h${level}`);
    heading.textContent = (node.textContent || "").trim();
    if (heading.textContent) {
      target.appendChild(heading);
    }
    return;
  }

  if (local === "p") {
    const text = (node.textContent || "").trim();
    if (text) {
      const p = document.createElement("p");
      p.textContent = text;
      target.appendChild(p);
    }
    for (const imgEl of Array.from(node.getElementsByTagName("*"))) {
      if (xmlLocalName(imgEl) === "image") {
        await appendOdfImage(imgEl, target, zip);
      }
    }
    return;
  }

  if (local === "list") {
    const ul = document.createElement("ul");
    for (const child of Array.from(node.children)) {
      if (xmlLocalName(child) !== "list-item") continue;
      const li = document.createElement("li");
      const text = (child.textContent || "").trim();
      if (text) {
        li.textContent = text;
        ul.appendChild(li);
      }
    }
    if (ul.children.length > 0) {
      target.appendChild(ul);
    }
    return;
  }

  if (local === "table") {
    const table = document.createElement("table");
    for (const rowEl of Array.from(node.getElementsByTagName("*"))) {
      if (xmlLocalName(rowEl) !== "table-row") continue;
      const tr = document.createElement("tr");
      for (const cellEl of Array.from(rowEl.children)) {
        if (xmlLocalName(cellEl) !== "table-cell") continue;
        const td = document.createElement("td");
        td.textContent = (cellEl.textContent || "").trim();
        tr.appendChild(td);
      }
      if (tr.children.length > 0) {
        table.appendChild(tr);
      }
    }
    if (table.children.length > 0) {
      target.appendChild(table);
    }
    return;
  }

  if (local === "image") {
    await appendOdfImage(node, target, zip);
    return;
  }

  for (const child of Array.from(node.children)) {
    await appendOdfNode(child, target, zip);
  }
}

async function appendOdfImage(
  imgEl: Element,
  target: HTMLElement,
  zip: JSZip
): Promise<void> {
  const href =
    imgEl.getAttribute("xlink:href") ||
    imgEl.getAttributeNS("http://www.w3.org/1999/xlink", "href");
  if (!href || href.startsWith("http://") || href.startsWith("https://")) {
    return;
  }
  const normalized = href.replace(/^\.\//, "");
  const file = zip.file(normalized);
  if (!file) return;
  const b64 = await file.async("base64");
  const img = document.createElement("img");
  img.src = `data:${guessImageMime(normalized)};base64,${b64}`;
  img.alt = normalized.split("/").pop() || "embedded image";
  target.appendChild(img);
}

export async function renderOdfDocument(
  buffer: ArrayBuffer,
  ext: string,
  contentEl: HTMLElement,
  strings: OfficeStrings
): Promise<{ summary: string }> {
  const zip = await JSZip.loadAsync(buffer);
  const contentXml = await zip.file("content.xml")?.async("text");
  if (!contentXml) {
    throw new Error("Missing content.xml in ODF archive");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(contentXml, "application/xml");

  const isPresentation = ext === "odp" || ext === "sxi";
  if (isPresentation) {
    const pages = Array.from(doc.getElementsByTagName("*")).filter(
      (el) => xmlLocalName(el) === "page"
    );
    if (pages.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = strings.emptyDocument;
      contentEl.appendChild(empty);
      return { summary: strings.slideSummary(0) };
    }

    const list = document.createElement("div");
    list.className = "slides-list";
    for (let i = 0; i < pages.length; i++) {
      const card = document.createElement("section");
      card.className = "slide-card";

      const header = document.createElement("div");
      header.className = "slide-header";
      header.textContent = strings.slideTitle(i + 1, pages.length);
      card.appendChild(header);

      const body = document.createElement("div");
      body.className = "slide-body";
      for (const child of Array.from(pages[i].children)) {
        await appendOdfNode(child, body, zip);
      }
      if (body.children.length === 0) {
        const empty = document.createElement("p");
        empty.className = "office-meta";
        empty.textContent = strings.emptyDocument;
        body.appendChild(empty);
      }
      card.appendChild(body);
      list.appendChild(card);
    }

    contentEl.appendChild(list);
    return { summary: strings.slideSummary(pages.length) };
  }

  const textRoot =
    Array.from(doc.getElementsByTagName("*")).find(
      (el) => xmlLocalName(el) === "text" || xmlLocalName(el) === "body"
    ) || doc.documentElement;

  const paper = document.createElement("article");
  paper.className = "doc-paper";
  for (const child of Array.from(textRoot.children)) {
    await appendOdfNode(child, paper, zip);
  }

  if (paper.children.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = strings.emptyDocument;
    contentEl.appendChild(empty);
  } else {
    contentEl.appendChild(paper);
  }

  return {
    summary: strings.docSummary(`OpenDocument (${ext.toUpperCase()})`),
  };
}
