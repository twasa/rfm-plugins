import { describe, it, expect, vi, afterEach } from "vitest";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { RFM_PLUGIN_PROTOCOL, type RfmPluginHostBridge, type RfmRenderPayload } from "@rfm-plugins/sdk";
import { renderOfficePayload } from "./main";

const mockHost: RfmPluginHostBridge = {
  notify: vi.fn(),
  openExternal: vi.fn(),
  reportError: vi.fn(),
};

function makePayload(
  name: string,
  extension: string,
  buffer: ArrayBuffer,
  language: "en" | "zh-TW" = "en"
): RfmRenderPayload {
  return {
    protocol: RFM_PLUGIN_PROTOCOL,
    type: "render",
    sessionId: "test-session",
    file: {
      name,
      extension,
      size: buffer.byteLength,
      modifiedMs: 1_700_000_000_000,
    },
    buffer,
    theme: "dark",
    language,
  };
}

describe("@rfm-plugins/office renderers", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
  });

  it("renders multi-sheet .xlsx and .ods spreadsheets and switches tabs", async () => {
    const wb = XLSX.utils.book_new();
    const s1 = XLSX.utils.aoa_to_sheet([
      ["Product", "Qty"],
      ["Widget", 42],
    ]);
    const s2 = XLSX.utils.aoa_to_sheet([["Region", "Total"], ["APAC", 99]]);
    XLSX.utils.book_append_sheet(wb, s1, "Sales");
    XLSX.utils.book_append_sheet(wb, s2, "Summary");

    for (const [ext, bookType] of [
      ["xlsx", "xlsx"],
      ["ods", "ods"],
    ] as const) {
      const out = XLSX.write(wb, { type: "array", bookType }) as ArrayBuffer;
      const container = document.createElement("div");
      document.body.appendChild(container);

      await renderOfficePayload(
        container,
        makePayload(`budget.${ext}`, ext, out),
        mockHost
      );

      expect(container.textContent).toContain("Sales");
      expect(container.textContent).toContain("Summary");
      expect(container.textContent).toContain("Widget");

      const tabs = container.querySelectorAll<HTMLButtonElement>(".sheet-tab");
      expect(tabs.length).toBe(2);
      tabs[1].click();
      expect(container.textContent).toContain("APAC");
      expect(container.textContent).toContain("99");
    }
  });

  it("renders .pptx slides in presentation order with text and tables", async () => {
    const zip = new JSZip();
    zip.file(
      "ppt/presentation.xml",
      `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <p:sldIdLst>
          <p:sldId id="256" r:id="rId2"/>
          <p:sldId id="257" r:id="rId1"/>
        </p:sldIdLst>
      </p:presentation>`
    );
    zip.file(
      "ppt/_rels/presentation.xml.rels",
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Target="slides/slide2.xml"/>
        <Relationship Id="rId2" Target="slides/slide1.xml"/>
      </Relationships>`
    );
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Welcome Deck</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld>
      </p:sld>`
    );
    zip.file(
      "ppt/slides/slide2.xml",
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <p:cSld><p:spTree><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Metric</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></p:spTree></p:cSld>
      </p:sld>`
    );

    const buf = await zip.generateAsync({ type: "arraybuffer" });
    const container = document.createElement("div");
    await renderOfficePayload(
      container,
      makePayload("roadmap.pptx", "pptx", buf),
      mockHost
    );

    const cards = container.querySelectorAll(".slide-card");
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain("Welcome Deck");
    expect(cards[1].textContent).toContain("Metric");
  });

  it("renders .odt document and .odp presentation from ODF content.xml", async () => {
    const odtZip = new JSZip();
    odtZip.file(
      "content.xml",
      `<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
        <office:body><office:text>
          <text:h text:outline-level="1">Architecture Note</text:h>
          <text:p>OpenDocument works offline.</text:p>
          <table:table><table:table-row><table:table-cell><text:p>Cell A</text:p></table:table-cell></table:table-row></table:table>
        </office:text></office:body>
      </office:document-content>`
    );
    const odtBuf = await odtZip.generateAsync({ type: "arraybuffer" });
    const odtContainer = document.createElement("div");
    await renderOfficePayload(
      odtContainer,
      makePayload("spec.odt", "odt", odtBuf),
      mockHost
    );
    expect(odtContainer.querySelector("h1")?.textContent).toBe("Architecture Note");
    expect(odtContainer.textContent).toContain("OpenDocument works offline.");
    expect(odtContainer.querySelector("td")?.textContent).toBe("Cell A");

    const odpZip = new JSZip();
    odpZip.file(
      "content.xml",
      `<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
        <office:body><office:presentation>
          <draw:page draw:name="page1"><draw:frame><draw:text-box><text:p>ODP Slide One</text:p></draw:text-box></draw:frame></draw:page>
        </office:presentation></office:body>
      </office:document-content>`
    );
    const odpBuf = await odpZip.generateAsync({ type: "arraybuffer" });
    const odpContainer = document.createElement("div");
    await renderOfficePayload(
      odpContainer,
      makePayload("deck.odp", "odp", odpBuf),
      mockHost
    );
    expect(odpContainer.querySelectorAll(".slide-card").length).toBe(1);
    expect(odpContainer.textContent).toContain("ODP Slide One");
  });

  it("extracts text from legacy binary OLE2 .ppt and .doc containers", async () => {
    // Build a minimal OLE2 .ppt with a TextCharsAtom (0x0FA0) UTF-16LE record
    const text = "Legacy PowerPoint Title";
    const textBytes = new Uint8Array(text.length * 2);
    for (let i = 0; i < text.length; i++) {
      textBytes[i * 2] = text.charCodeAt(i) & 0xff;
      textBytes[i * 2 + 1] = text.charCodeAt(i) >> 8;
    }
    const pptStream = new Uint8Array(8 + textBytes.length);
    const view = new DataView(pptStream.buffer);
    view.setUint16(0, 0x0000, true); // recVer = 0
    view.setUint16(2, 0x0fa0, true); // TextCharsAtom
    view.setUint32(4, textBytes.length, true);
    pptStream.set(textBytes, 8);

    const pptCfb = XLSX.CFB.utils.cfb_new();
    XLSX.CFB.utils.cfb_add(pptCfb, "PowerPoint Document", pptStream);
    const pptOut = XLSX.CFB.write(pptCfb, { type: "array" }) as Uint8Array;
    const pptBuf = pptOut.buffer.slice(
      pptOut.byteOffset,
      pptOut.byteOffset + pptOut.byteLength
    ) as ArrayBuffer;

    const pptContainer = document.createElement("div");
    await renderOfficePayload(
      pptContainer,
      makePayload("old.ppt", "ppt", pptBuf),
      mockHost
    );
    expect(pptContainer.querySelector(".office-banner")).toBeTruthy();
    expect(pptContainer.textContent).toContain("Legacy PowerPoint Title");

    // Build a minimal OLE2 .doc with a WordDocument UTF-16LE stream
    const docText = "Legacy Word Paragraph Content";
    const docStream = new Uint8Array(docText.length * 2);
    for (let i = 0; i < docText.length; i++) {
      docStream[i * 2] = docText.charCodeAt(i) & 0xff;
      docStream[i * 2 + 1] = docText.charCodeAt(i) >> 8;
    }
    const docCfb = XLSX.CFB.utils.cfb_new();
    XLSX.CFB.utils.cfb_add(docCfb, "WordDocument", docStream);
    const docOut = XLSX.CFB.write(docCfb, { type: "array" }) as Uint8Array;
    const docBuf = docOut.buffer.slice(
      docOut.byteOffset,
      docOut.byteOffset + docOut.byteLength
    ) as ArrayBuffer;

    const docContainer = document.createElement("div");
    await renderOfficePayload(
      docContainer,
      makePayload("old.doc", "doc", docBuf),
      mockHost
    );
    expect(docContainer.querySelector(".office-banner")).toBeTruthy();
    expect(docContainer.textContent).toContain("Legacy Word Paragraph Content");
  });
});
