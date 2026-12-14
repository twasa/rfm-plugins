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

function resolveZipPath(baseDir: string, relativeTarget: string): string {
  const cleaned = relativeTarget.replace(/\\/g, "/");
  if (cleaned.startsWith("/")) {
    return cleaned.slice(1);
  }
  const parts = `${baseDir}/${cleaned}`.split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join("/");
}

async function resolveOrderedSlidePaths(zip: JSZip): Promise<string[]> {
  const presXml = await zip.file("ppt/presentation.xml")?.async("text");
  const relsXml = await zip.file("ppt/_rels/presentation.xml.rels")?.async("text");

  if (presXml && relsXml) {
    const parser = new DOMParser();
    const presDoc = parser.parseFromString(presXml, "application/xml");
    const relsDoc = parser.parseFromString(relsXml, "application/xml");

    const relMap = new Map<string, string>();
    for (const rel of Array.from(relsDoc.getElementsByTagName("Relationship"))) {
      const id = rel.getAttribute("Id");
      const target = rel.getAttribute("Target");
      if (id && target) {
        relMap.set(id, resolveZipPath("ppt", target));
      }
    }

    const ordered: string[] = [];
    for (const sldId of Array.from(presDoc.getElementsByTagName("*"))) {
      if (xmlLocalName(sldId) !== "sldid") continue;
      const rId =
        sldId.getAttribute("r:id") ||
        sldId.getAttributeNS(
          "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
          "id"
        );
      if (rId && relMap.has(rId)) {
        const targetPath = relMap.get(rId)!;
        if (zip.file(targetPath)) {
          ordered.push(targetPath);
        }
      }
    }
    if (ordered.length > 0) {
      return ordered;
    }
  }

  return Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export async function renderPptx(
  buffer: ArrayBuffer,
  contentEl: HTMLElement,
  strings: OfficeStrings
): Promise<{ summary: string }> {
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = await resolveOrderedSlidePaths(zip);

  if (slidePaths.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = strings.emptyDocument;
    contentEl.appendChild(empty);
    return { summary: strings.slideSummary(0) };
  }

  const list = document.createElement("div");
  list.className = "slides-list";
  const parser = new DOMParser();

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideXml = await zip.file(slidePath)?.async("text");
    if (!slideXml) continue;

    const slideDoc = parser.parseFromString(slideXml, "application/xml");
    const slideFileName = slidePath.split("/").pop() || "";
    const slideRelsPath = `ppt/slides/_rels/${slideFileName}.rels`;
    const slideRelsXml = await zip.file(slideRelsPath)?.async("text");
    const imageRelMap = new Map<string, string>();
    if (slideRelsXml) {
      const relsDoc = parser.parseFromString(slideRelsXml, "application/xml");
      for (const rel of Array.from(relsDoc.getElementsByTagName("Relationship"))) {
        const id = rel.getAttribute("Id");
        const target = rel.getAttribute("Target");
        if (id && target && !target.startsWith("http")) {
          imageRelMap.set(id, resolveZipPath("ppt/slides", target));
        }
      }
    }

    const card = document.createElement("section");
    card.className = "slide-card";

    const header = document.createElement("div");
    header.className = "slide-header";
    header.textContent = strings.slideTitle(i + 1, slidePaths.length);
    card.appendChild(header);

    const body = document.createElement("div");
    body.className = "slide-body";

    // Extract text paragraphs outside tables
    const allElements = Array.from(slideDoc.getElementsByTagName("*"));
    const tableParagraphs = new Set<Element>();
    for (const el of allElements) {
      if (xmlLocalName(el) === "tbl") {
        for (const p of Array.from(el.getElementsByTagName("*"))) {
          if (xmlLocalName(p) === "p") tableParagraphs.add(p);
        }
      }
    }

    for (const el of allElements) {
      const local = xmlLocalName(el);
      if (local === "p" && !tableParagraphs.has(el)) {
        const textParts: string[] = [];
        for (const child of Array.from(el.getElementsByTagName("*"))) {
          if (xmlLocalName(child) === "t" && child.textContent) {
            textParts.push(child.textContent);
          }
        }
        const line = textParts.join("").trim();
        if (line) {
          const p = document.createElement("p");
          p.textContent = line;
          body.appendChild(p);
        }
      } else if (local === "tbl") {
        const table = document.createElement("table");
        for (const trEl of Array.from(el.children)) {
          if (xmlLocalName(trEl) !== "tr") continue;
          const tr = document.createElement("tr");
          for (const tcEl of Array.from(trEl.children)) {
            if (xmlLocalName(tcEl) !== "tc") continue;
            const td = document.createElement("td");
            const cellTexts: string[] = [];
            for (const tEl of Array.from(tcEl.getElementsByTagName("*"))) {
              if (xmlLocalName(tEl) === "t" && tEl.textContent) {
                cellTexts.push(tEl.textContent);
              }
            }
            td.textContent = cellTexts.join(" ").trim();
            tr.appendChild(td);
          }
          table.appendChild(tr);
        }
        if (table.children.length > 0) {
          body.appendChild(table);
        }
      } else if (local === "blip") {
        const embedId =
          el.getAttribute("r:embed") ||
          el.getAttributeNS(
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
            "embed"
          );
        if (embedId && imageRelMap.has(embedId)) {
          const imgPath = imageRelMap.get(embedId)!;
          const imgFile = zip.file(imgPath);
          if (imgFile) {
            const b64 = await imgFile.async("base64");
            const img = document.createElement("img");
            img.src = `data:${guessImageMime(imgPath)};base64,${b64}`;
            img.alt = imgPath.split("/").pop() || "slide image";
            body.appendChild(img);
          }
        }
      }
    }

    if (body.children.length === 0) {
      const emptySlide = document.createElement("p");
      emptySlide.className = "office-meta";
      emptySlide.textContent = strings.emptyDocument;
      body.appendChild(emptySlide);
    }

    card.appendChild(body);
    list.appendChild(card);
  }

  contentEl.appendChild(list);
  return { summary: strings.slideSummary(slidePaths.length) };
}
