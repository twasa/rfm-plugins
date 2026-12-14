import * as XLSX from "xlsx";
import type { OfficeStrings } from "../i18n";

const ROW_PAGE_SIZE = 300;
const MAX_COLUMNS = 80;

function columnIndexToLabel(index: number): string {
  let label = "";
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

export interface SpreadsheetRenderResult {
  summary: string;
}

export function renderSpreadsheet(
  buffer: ArrayBuffer,
  rootEl: HTMLElement,
  contentEl: HTMLElement,
  strings: OfficeStrings
): SpreadsheetRenderResult {
  const workbook = XLSX.read(new Uint8Array(buffer), {
    type: "array",
    cellDates: true,
    dense: true,
  });

  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = strings.emptySheet;
    contentEl.appendChild(empty);
    return { summary: strings.sheetSummary(0, 0) };
  }

  let activeIndex = 0;

  const tabsBar = document.createElement("div");
  tabsBar.className = "sheet-tabs";
  rootEl.insertBefore(tabsBar, contentEl);

  const renderActiveSheet = () => {
    contentEl.replaceChildren();
    const sheetName = sheetNames[activeIndex];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    if (rows.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = strings.emptySheet;
      contentEl.appendChild(empty);
      return;
    }

    let colCount = 0;
    const sampleLimit = Math.min(rows.length, ROW_PAGE_SIZE);
    for (let i = 0; i < sampleLimit; i++) {
      if (rows[i].length > colCount) {
        colCount = rows[i].length;
      }
    }
    colCount = Math.min(Math.max(colCount, 1), MAX_COLUMNS);

    const wrap = document.createElement("div");
    wrap.className = "sheet-table-wrap";
    const table = document.createElement("table");
    table.className = "sheet-table";

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.className = "sheet-row-num";
    corner.textContent = "#";
    headerRow.appendChild(corner);
    for (let c = 0; c < colCount; c++) {
      const th = document.createElement("th");
      th.textContent = columnIndexToLabel(c);
      headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    table.appendChild(tbody);
    wrap.appendChild(table);
    contentEl.appendChild(wrap);

    let renderedRows = 0;
    const footer = document.createElement("div");
    footer.className = "sheet-footer";
    const statusSpan = document.createElement("span");
    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "office-btn";
    moreBtn.textContent = strings.loadMoreRows(ROW_PAGE_SIZE);
    footer.appendChild(statusSpan);
    footer.appendChild(moreBtn);

    const appendRows = (limit: number) => {
      const end = Math.min(rows.length, renderedRows + limit);
      const frag = document.createDocumentFragment();
      for (let r = renderedRows; r < end; r++) {
        const tr = document.createElement("tr");
        const numTd = document.createElement("td");
        numTd.className = "sheet-row-num";
        numTd.textContent = String(r + 1);
        tr.appendChild(numTd);

        const rowData = rows[r] || [];
        for (let c = 0; c < colCount; c++) {
          const td = document.createElement("td");
          const val = rowData[c];
          td.textContent = val === null || val === undefined ? "" : String(val);
          tr.appendChild(td);
        }
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);
      renderedRows = end;
      statusSpan.textContent = strings.showingRows(renderedRows, rows.length);
      moreBtn.style.display = renderedRows < rows.length ? "inline-flex" : "none";
    };

    moreBtn.addEventListener("click", () => appendRows(ROW_PAGE_SIZE));
    appendRows(ROW_PAGE_SIZE);
    contentEl.appendChild(footer);
  };

  sheetNames.forEach((name, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `sheet-tab${idx === 0 ? " active" : ""}`;
    btn.textContent = name;
    btn.addEventListener("click", () => {
      activeIndex = idx;
      Array.from(tabsBar.children).forEach((el, i) => {
        el.classList.toggle("active", i === idx);
      });
      renderActiveSheet();
    });
    tabsBar.appendChild(btn);
  });

  const firstSheetRows = XLSX.utils.sheet_to_json<unknown[]>(
    workbook.Sheets[sheetNames[0]],
    { header: 1, defval: "" }
  ).length;

  renderActiveSheet();

  return {
    summary: strings.sheetSummary(sheetNames.length, firstSheetRows),
  };
}
