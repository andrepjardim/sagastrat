// Parses raw HTML from sce.pt/pesquisa-certificados/ into structured data.
// All DOM manipulation uses DOMParser so it runs in-browser (no external deps).

export interface ScrapedCertificate {
  certificate_number: string;
  energy_class: string;
  document_type: string;
  address: string;
  locality: string;
  parish_name: string;
  municipality: string;
  issue_date: string;
  validity_date: string;
  expert_number: string;
  conservatory: string;
  property_number: string;
  matricial_article: string;
  fraction: string;
  cert_status: string;
}

export interface SceSelectOption {
  value: string;
  label: string;
}

export interface ParsedInitPage {
  /** All hidden form fields (VIEWSTATE, EVENTVALIDATION, etc.) */
  hiddenFields: Record<string, string>;
  /** Municipality options from the <select> on the search form */
  municipalities: SceSelectOption[];
  /** Parish options (initially full list; filtered by municipality in UI) */
  parishes: SceSelectOption[];
  /** True when the page contains actual result divs (i.e. a search was run) */
  hasResults: boolean;
}

export interface ParsedResultPage {
  certificates: ScrapedCertificate[];
  /** Total number of pages as parsed from pagination buttons */
  totalPages: number;
  /** Hidden fields to carry forward for next POST (page navigation) */
  hiddenFields: Record<string, string>;
}

// ── helpers ───────────────────────────────────────────────────────────────────

function imgSrcToClass(src: string): string {
  const filename = src.split("/").pop()?.toUpperCase() ?? "";
  if (filename.includes("AMAIS") || filename.includes("A+")) return "A+";
  for (const letter of ["A", "B", "C", "D", "E", "F", "G"]) {
    if (new RegExp(`^${letter}[_.]`).test(filename)) return letter;
  }
  return "N/D";
}

function labelNextText(container: Element, pattern: string): string {
  const re = new RegExp(pattern, "i");
  const labels = container.querySelectorAll("label");
  for (const label of labels) {
    if (!re.test(label.textContent ?? "")) continue;
    // Walk siblings after the label to find the first non-empty text
    let node: Node | null = label.nextSibling;
    while (node) {
      const text =
        node.nodeType === Node.TEXT_NODE
          ? (node.textContent ?? "").trim()
          : (node as Element).textContent?.trim() ?? "";
      if (text) return text;
      node = node.nextSibling;
    }
    // Fallback: look for <strong> inside the same parent row
    const strong = (label.closest("div, tr, td") ?? container).querySelector("strong");
    if (strong) return strong.textContent?.trim() ?? "N/D";
  }
  return "N/D";
}

function extractHiddenFields(doc: Document): Record<string, string> {
  const fields: Record<string, string> = {};
  doc.querySelectorAll<HTMLInputElement>("input[type='hidden']").forEach((el) => {
    if (el.name) fields[el.name] = el.value;
  });
  return fields;
}

function extractSelectOptions(
  doc: Document,
  selectId: string,
): SceSelectOption[] {
  const select = doc.getElementById(selectId) as HTMLSelectElement | null;
  if (!select) return [];
  const opts: SceSelectOption[] = [];
  select.querySelectorAll<HTMLOptionElement>("option").forEach((opt) => {
    if (opt.value && opt.value !== "0") {
      opts.push({ value: opt.value, label: opt.text.trim() });
    }
  });
  return opts;
}

function parseCertDiv(div: Element, statusMap: Record<string, string>): ScrapedCertificate {
  const cert: ScrapedCertificate = {
    certificate_number: "N/D",
    energy_class: "N/D",
    document_type: "N/D",
    address: "N/D",
    locality: "N/D",
    parish_name: "N/D",
    municipality: "N/D",
    issue_date: "N/D",
    validity_date: "N/D",
    expert_number: "N/D",
    conservatory: "N/D",
    property_number: "N/D",
    matricial_article: "N/D",
    fraction: "N/D",
    cert_status: "N/D",
  };

  // Certificate number: look for "DOCUMENTO N" label followed by <strong>
  const docLabel = Array.from(div.querySelectorAll("label")).find((l) =>
    /DOCUMENTO\s*N/i.test(l.textContent ?? ""),
  );
  if (docLabel) {
    const strong =
      docLabel.nextElementSibling?.tagName === "STRONG"
        ? docLabel.nextElementSibling
        : (docLabel.closest("div, td") ?? div).querySelector("strong");
    if (strong) cert.certificate_number = strong.textContent?.trim() ?? "N/D";
  }
  // Fallback: parse from div id="div_SCExxxxx"
  if (cert.certificate_number === "N/D") {
    const id = div.getAttribute("id") ?? "";
    if (id.startsWith("div_")) cert.certificate_number = id.slice(4);
  }

  // Energy class from the certificate image
  const img = div.querySelector<HTMLImageElement>(
    "img[src*='classesEnergeticas'], img[src*='classe']",
  );
  if (img) cert.energy_class = imgSrcToClass(img.getAttribute("src") ?? "");

  // Text fields via label-next-text
  cert.document_type = labelNextText(div, "TIPO DE DOCUMENTO");
  cert.address       = labelNextText(div, "MORADA");
  cert.locality      = labelNextText(div, "LOCALIDADE");
  cert.parish_name   = labelNextText(div, "FREGUESIA");
  cert.municipality  = labelNextText(div, "CONCELHO");
  cert.issue_date    = labelNextText(div, "DATA DE EMISS");
  cert.validity_date = labelNextText(div, "DATA DE VALID");
  cert.expert_number = labelNextText(div, "PERITO QUALIFICADO");

  // Registry info: "Imóvel descrito na Conservatória … sob o nº …"
  const registryEl = Array.from(div.querySelectorAll("*")).find((el) =>
    /Im[oó]vel descrito/i.test(el.textContent ?? ""),
  );
  if (registryEl) {
    const strongs = registryEl.querySelectorAll("strong");
    if (strongs[0]) cert.conservatory    = strongs[0].textContent?.trim() ?? "N/D";
    if (strongs[1]) cert.property_number = strongs[1].textContent?.trim() ?? "N/D";
  }

  // Matricial article
  const matricialEl = Array.from(div.querySelectorAll("*")).find((el) =>
    /Art\.\s*matricial/i.test(el.textContent ?? ""),
  );
  if (matricialEl) {
    const strongs = matricialEl.querySelectorAll("strong");
    if (strongs[0]) cert.matricial_article = strongs[0].textContent?.trim() ?? "N/D";
    if (strongs[1]) cert.fraction          = strongs[1].textContent?.trim() ?? "N/D";
  }

  cert.cert_status = statusMap[cert.certificate_number] ?? "N/D";
  return cert;
}

// ── public API ────────────────────────────────────────────────────────────────

/** Parse the initial (empty) SCE search page to extract form fields and dropdowns. */
export function parseInitPage(html: string): ParsedInitPage {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return {
    hiddenFields:  extractHiddenFields(doc),
    // Common select IDs on sce.pt; adjust if the site changes
    municipalities: extractSelectOptions(doc, "ceConcelho"),
    parishes:       extractSelectOptions(doc, "ceFreguesia"),
    hasResults:     doc.querySelectorAll("div[id^='div_SCE']").length > 0,
  };
}

/** Parse a page that may contain certificate results and pagination. */
export function parseResultPage(html: string): ParsedResultPage {
  const doc = new DOMParser().parseFromString(html, "text/html");

  // Hidden fields (carry forward for page navigation)
  const hiddenFields = extractHiddenFields(doc);

  // Total pages: try "last page" button first, then numbered buttons
  let totalPages = 1;
  const lastBtn = doc.querySelector<HTMLInputElement>(
    "input[name='navVoltaTudo'][value='>>']",
  );
  if (lastBtn) {
    const m = (lastBtn.getAttribute("onclick") ?? "").match(/paginateSubmit\((\d+)\)/);
    if (m) totalPages = parseInt(m[1], 10);
  } else {
    let max = 1;
    doc
      .querySelectorAll<HTMLInputElement>("input[name='bt_navegacao']")
      .forEach((btn) => {
        const v = parseInt(btn.value, 10);
        if (!isNaN(v) && v > max) max = v;
      });
    totalPages = max;
  }

  // Build a status map from the summary table (cert number → status)
  const statusMap: Record<string, string> = {};
  const table = doc.querySelector<HTMLTableElement>("#dadosCE");
  if (table) {
    Array.from(table.querySelectorAll("tr")).forEach((tr, i) => {
      if (i === 0) return; // header row
      const tds = tr.querySelectorAll("td");
      if (tds.length >= 6) {
        const num = tds[0].querySelector("a")?.textContent?.trim();
        if (num) statusMap[num] = tds[5].textContent?.trim() ?? "N/D";
      }
    });
  }

  // Parse certificate divs
  const certificates: ScrapedCertificate[] = [];
  doc.querySelectorAll("div[id^='div_SCE']").forEach((div) => {
    try {
      certificates.push(parseCertDiv(div, statusMap));
    } catch {
      // skip malformed div
    }
  });

  return { certificates, totalPages, hiddenFields };
}

/** Build the POST form params for page navigation (ASP.NET-style paginate). */
export function buildPageNavParams(
  hiddenFields: Record<string, string>,
  targetPage: number,
): Record<string, string> {
  return {
    ...hiddenFields,
    // Most ASP.NET sites use __EVENTTARGET/__EVENTARGUMENT for postback
    __EVENTTARGET:   "bt_navegacao",
    __EVENTARGUMENT: String(targetPage),
    bt_navegacao:    String(targetPage),
    ceResultsPorPagina: "50",
  };
}

/** Build the initial search POST params. */
export function buildSearchParams(
  hiddenFields: Record<string, string>,
  municipalityValue: string,
  parishValue: string,
): Record<string, string> {
  return {
    ...hiddenFields,
    ceConcelho:         municipalityValue,
    ceFreguesia:        parishValue,
    ceResultsPorPagina: "50",
    bt_pesquisar:       "Pesquisar",
  };
}
