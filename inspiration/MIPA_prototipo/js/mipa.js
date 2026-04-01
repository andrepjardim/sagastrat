/* ═══════════════════════════════════════════════════════════════
   APJ · MIPA RAM — Application Logic
   v0.55

   Dependências (carregadas antes deste ficheiro):
     - leaflet.js
     - leaflet.markercluster.js
     - leaflet.draw.js
     - xlsx.full.min.js
     - jszip.min.js
     - jspdf.umd.min.js
     - jspdf.plugin.autotable.min.js
     - freguesias_ram.js  ← dados estáticos RAM

   Estrutura:
   01. Colours & Constants
   02. State
   03. Map Init & Tile Layers
   04. Marker rendering
   05. Filters & List
   06. Popup (SCE pins)
   07. Custom Pins
   08. Geocoding
   09. Import (Excel / SCE)
   10. Export / Session save-restore
   11. Consultores & Peritos
   12. Dashboard
   13. Zones
   14. Freguesias (toggle layer)
   15. Reports
   16. Utilities
═══════════════════════════════════════════════════════════════ */

// ═══════════════════════════════════════════════════════════════
// COLOURS
// ═══════════════════════════════════════════════════════════════
const CC = {
  "A+": "#00c96e",
  A: "#52d162",
  B: "#a3d954",
  "B-": "#c4e044",
  C: "#f5e642",
  D: "#f5b942",
  E: "#f58c42",
  F: "#f55c42",
  G: "#d62b2b",
  "N/D": "#888",
};
const clr = (c) => CC[(c || "").trim().toUpperCase()] || "#888";
const STORAGE_KEY = "sce_session_v1";

// ═══════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════
let map,
  allData = [],
  filtered = [],
  activeIdx = null,
  lMarkers = {};
let geocoding = false,
  activeSet = {
    classe: new Set(),
    estado: new Set(),
    tipo: new Set(),
    contactado: new Set(["Sim", "Não", "Pendente", ""]),
  };
let draggingIdx = null,
  currentPopIdx = null;

// ═══════════════════════════════════════════════════════════════
// ZONE / FREG / CUSTOM-PIN STATE — declared early so applyFilters
// never references undefined (var hoisting would leave them as
// undefined until the later script block executes, causing TypeError)
// ═══════════════════════════════════════════════════════════════
var zones = [];
var zoneLayerGroup = null;
var activeSetZone = new Set();
var activeSetFreg = new Set();
var freg_data = [];
var freg_visible = true;
var customPins = [];
var cpinMarkers = {};
var routes = []; // Array of route plan objects — persisted in session
var sceImportLog = []; // Log of SCE Excel import operations — persisted in session

// ═══════════════════════════════════════════════════════════════
// MAP INIT
// ═══════════════════════════════════════════════════════════════
window.addEventListener("DOMContentLoaded", () => {
  map = L.map("map", { zoomControl: true }).setView([32.6501, -16.9141], 13);

  // ── Tile layers ──────────────────────────────────────────────
  const tileLayers = {
    "🌙 Escuro (padrão)": L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OSM</a> © <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 19,
      },
    ),
    "🗺️ OSM Detalhado (nº de porta)": L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        subdomains: "abc",
        maxZoom: 19,
      },
    ),
    "📍 OSM Standard": L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        subdomains: "abc",
        maxZoom: 19,
      },
    ),
    "☀️ Claro (CARTO)": L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OSM</a> © <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 19,
      },
    ),
    "🛰️ Satélite (ESRI)": L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics",
        maxZoom: 19,
      },
    ),
    "🛰️+🗺️ Satélite + ruas": L.layerGroup([
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: "Tiles © Esri" },
      ),
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, opacity: 1 },
      ),
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, opacity: 1 },
      ),
    ]),
  };

  // Start with dark layer
  let activeLayerName = "🌙 Escuro (padrão)";
  tileLayers[activeLayerName].addTo(map);

  // Custom layer picker button — use existing HTML elements
  const layerDefs = [
    { key: "🌙 Escuro (padrão)", icon: "🌙", label: "Escuro (padrão)" },
    {
      key: "🗺️ OSM Detalhado (nº de porta)",
      icon: "🗺️",
      label: "OSM Detalhado (nº de porta)",
    },
    { key: "📍 OSM Standard", icon: "📍", label: "OSM Standard" },
    { key: "☀️ Claro (CARTO)", icon: "☀️", label: "Claro (CARTO)" },
    { key: "🛰️ Satélite (ESRI)", icon: "🛰️", label: "Satélite (ESRI)" },
    {
      key: "🛰️+🗺️ Satélite + ruas",
      icon: "🛰️",
      label: "Satélite + ruas",
    },
  ];

  // Use existing HTML elements (already in #map-search-bar)
  const layerBtn = document.getElementById("layer-btn");
  const layerMenu = document.getElementById("layer-menu");

  // Build menu content
  layerMenu.innerHTML =
    `<div class="layer-menu-title">Camada do mapa</div>` +
    layerDefs
      .map(
        (l, i) =>
          `${i === 4 ? '<div class="layer-sep"></div>' : ""}
               <div class="layer-opt${l.key === activeLayerName ? " active" : ""}" data-key="${l.key}">
                 <div class="layer-radio"></div>
                 <span>${l.icon} ${l.label}</span>
               </div>`,
      )
      .join("");

  // Toggle open/close
  layerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    layerBtn.classList.toggle("open");
    layerMenu.classList.toggle("open");
  });

  // Close on outside click
  document.addEventListener("click", () => {
    layerBtn.classList.remove("open");
    layerMenu.classList.remove("open");
  });
  layerMenu.addEventListener("click", (e) => e.stopPropagation());

  // Layer selection
  layerMenu.querySelectorAll(".layer-opt").forEach((opt) => {
    opt.addEventListener("click", () => {
      const key = opt.dataset.key;
      if (key === activeLayerName) return;
      if (tileLayers[activeLayerName].getLayers) {
        tileLayers[activeLayerName]
          .getLayers()
          .forEach((l) => map.removeLayer(l));
      } else {
        map.removeLayer(tileLayers[activeLayerName]);
      }
      activeLayerName = key;
      tileLayers[activeLayerName].addTo(map);
      layerMenu
        .querySelectorAll(".layer-opt")
        .forEach((o) =>
          o.classList.toggle("active", o.dataset.key === activeLayerName),
        );
      layerBtn.classList.remove("open");
      layerMenu.classList.remove("open");
    });
  });

  // MarkerCluster group — dramatically improves performance with 2000+ pins
  window.markerCluster = L.markerClusterGroup({
    chunkedLoading: true,
    chunkInterval: 50,
    maxClusterRadius: 50,
    disableClusteringAtZoom: 17,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      const n = cluster.getChildCount();
      const sz = n < 10 ? "small" : n < 50 ? "medium" : "large";
      return L.divIcon({
        html: `<div><span>${n}</span></div>`,
        className: `marker-cluster marker-cluster-${sz}`,
        iconSize: [40, 40],
      });
    },
  });
  map.addLayer(window.markerCluster);

  // Show add-pin button
  document.getElementById("btn-add-pin").classList.add("visible");

  // Drop on map for manual positioning
  const mapEl = document.getElementById("map");
  mapEl.addEventListener("dragover", (e) => {
    e.preventDefault();
    document.getElementById("drop-hint").classList.add("active");
  });
  mapEl.addEventListener("dragleave", () =>
    document.getElementById("drop-hint").classList.remove("active"),
  );
  mapEl.addEventListener("drop", (e) => {
    e.preventDefault();
    document.getElementById("drop-hint").classList.remove("active");
    if (draggingIdx === null) return;
    const rect = mapEl.getBoundingClientRect();
    const pt = map.containerPointToLatLng([
      e.clientX - rect.left,
      e.clientY - rect.top,
    ]);
    manualPlace(draggingIdx, pt.lat, pt.lng);
    draggingIdx = null;
  });

  // Try to restore session from localStorage
  tryRestoreAuto();

  // Try to auto-load peritos from data/ folder
  tryAutoLoadPeritos();
  // Try to auto-load consultores from data/ folder
  tryAutoLoadConsultores();
});

// ═══════════════════════════════════════════════════════════════
// TABS
// ═══════════════════════════════════════════════════════════════
function setTab(name) {
  document.querySelectorAll(".sb-tab").forEach((t, i) => {
    t.classList.toggle(
      "active",
      (name === "list" && i === 0) ||
        (name === "filters" && i === 1) ||
        (name === "dash" && i === 2) ||
        (name === "ungeo" && t.id === "tab-ungeo") ||
        (name === "routes" && t.id === "tab-routes"),
    );
  });
  document
    .querySelectorAll(".sb-panel")
    .forEach((p) => p.classList.remove("active"));
  document.getElementById("panel-" + name)?.classList.add("active");
  if (name === "dash") buildDashboard();
  if (name === "routes") renderRoutesList();
}

// ═══════════════════════════════════════════════════════════════
// FILE LOADING — new Excel from scraper
// ═══════════════════════════════════════════════════════════════
document.getElementById("file-input").addEventListener("change", function (e) {
  const f = e.target.files[0];
  if (!f) return;
  readXlsx(f, (rows) => {
    const newRows = rows.map((r, i) => ({
      idx: i,
      cert: r["Nº Certificado"] || "",
      classe: r["Classe Energética"] || "N/D",
      tipo: r["Tipo de Documento"] || "",
      morada: r["Morada / Localização"] || "",
      local: r["Localidade"] || "",
      freg: r["Freguesia"] || "",
      conc: r["Concelho"] || "",
      emissao: r["Data de Emissão"] || "",
      validade: r["Data de Validade"] || "",
      perito: r["Nº Perito Qualificado"] || "",
      conserv: r["Conservatória"] || "",
      sobN: r["Sob o Nº"] || "",
      artM: r["Art. Matricial"] || "",
      frac: r["Fracção Autónoma"] || "",
      estado: r["Estado"] || "",
      // extra fields
      proprietario: "",
      contacto: "",
      contactado: "",
      dataContacto: "",
      interesse: "",
      comentarios: "",
      consultor: "",
      pipeline: "prospecto",
      history: [],
      ficheiros: [], // [{name, type, size, data (b64)}]
      // geo
      lat: null,
      lng: null,
      ok: false,
      fail: false,
      manual: false,
    }));
    importWithDupCheck(newRows);
  });
  e.target.value = "";
});

// ═══════════════════════════════════════════════════════════════
// SESSION LOAD — Excel session file
// ═══════════════════════════════════════════════════════════════
document
  .getElementById("session-input")
  .addEventListener("change", function (e) {
    const f = e.target.files[0];
    if (!f) return;

    // JSON session (.apjsession or .json)
    if (f.name.endsWith(".apjsession") || f.name.endsWith(".json")) {
      const reader = new FileReader();
      reader.onload = (ev) => loadSessionFromJSON(ev.target.result, f.name);
      reader.readAsText(f, "UTF-8");
      e.target.value = "";
      return;
    }

    // Legacy Excel session (.xlsx)
    readXlsx(f, (rows, wb) => {
      allData = rows.map((r, i) => {
        let ficheiros = [];
        try {
          ficheiros = JSON.parse(r["_ficheiros"] || "[]");
        } catch (e) {}
        return {
          idx: i,
          cert: r["Nº Certificado"] || "",
          classe: r["Classe Energética"] || "N/D",
          tipo: r["Tipo de Documento"] || "",
          morada: r["Morada / Localização"] || "",
          local: r["Localidade"] || "",
          freg: r["Freguesia"] || "",
          conc: r["Concelho"] || "",
          emissao: r["Data de Emissão"] || "",
          validade: r["Data de Validade"] || "",
          perito: r["Nº Perito Qualificado"] || "",
          conserv: r["Conservatória"] || "",
          sobN: r["Sob o Nº"] || "",
          artM: r["Art. Matricial"] || "",
          frac: r["Fracção Autónoma"] || "",
          estado: r["Estado"] || "",
          proprietario: r["_proprietario"] || "",
          contacto: r["_contacto"] || "",
          contactado: r["_contactado"] || "",
          dataContacto: r["_dataContacto"] || "",
          interesse: r["_interesse"] || "",
          comentarios: r["_comentarios"] || "",
          ficheiros,
          lat: r["_lat"] ? parseFloat(r["_lat"]) : null,
          lng: r["_lng"] ? parseFloat(r["_lng"]) : null,
          ok: r["_lat"] ? true : false,
          fail: false,
          manual: r["_manual"] === "true" || r["_manual"] === true,
          consultor: r["_consultor"] || "",
          pipeline: r["_pipeline"] || "prospecto",
          history: (() => {
            try {
              return JSON.parse(r["_history"] || "[]");
            } catch (e) {
              return [];
            }
          })(),
        };
      });
      // Restore Peritos_DB embedded in session Excel
      if (wb.SheetNames.includes("Peritos_DB")) {
        const pRows = XLSX.utils.sheet_to_json(wb.Sheets["Peritos_DB"], {
          defval: "",
        });
        if (pRows.length) {
          buildPeritosDB(pRows);
          document.getElementById("peritos-btn-label").textContent =
            `Peritos (${Object.keys(peritosDB).length})`;
        }
      }

      // Restore Consultores_DB embedded in session Excel
      if (wb.SheetNames.includes("Consultores_DB")) {
        const cRows = XLSX.utils.sheet_to_json(wb.Sheets["Consultores_DB"], {
          defval: "",
        });
        if (cRows.length) {
          buildConsultoresDB(cRows);
          const btnLbl = document.getElementById("consultores-btn-label");
          if (btnLbl)
            btnLbl.textContent = `Consultores (${consultoresArr.length})`;
          refreshAllConsultorSelects();
        }
      }

      onDataLoaded();
      // Re-place all markers that have coords
      allData.forEach((d) => {
        if (d.ok) placeMarker(d);
      });
      // Restore custom pins from second sheet if present
      if (wb.SheetNames.includes("Pins_Personalizados")) {
        const cpRows = XLSX.utils.sheet_to_json(
          wb.Sheets["Pins_Personalizados"],
          { defval: "" },
        );
        customPins = [];
        Object.values(cpinMarkers).forEach((m) =>
          (window.markerCluster || map).removeLayer(m),
        );
        cpinMarkers = {};
        cpRows.forEach((r) => {
          if (!r._lat) return;
          let cpFicheiros = [];
          try {
            cpFicheiros = JSON.parse(r._ficheiros || "[]");
          } catch (e) {}
          const pin = {
            id: r._id || "cp_" + Date.now() + "_" + Math.random(),
            lat: parseFloat(r._lat),
            lng: parseFloat(r._lng),
            morada: r["Morada / Localização"] || "",
            local: r["Localidade"] || "",
            freg: r["Freguesia"] || "",
            conc: r["Concelho"] || "",
            artM: r["Art. Matricial"] || "",
            frac: r["Fracção Autónoma"] || "",
            conserv: r["Conservatória"] || "",
            sobN: r["Sob o Nº"] || "",
            cert: r["Nº Certificado"] || "",
            classe: r["Classe Energética"] || "",
            proprietario: r._proprietario || "",
            contacto: r._contacto || "",
            contactado: r._contactado || "",
            dataContacto: r._dataContacto || "",
            interesse: r._interesse || "",
            notas: r._comentarios || "",
            consultor: r._consultor || "",
            pipeline: r._pipeline || "prospecto",
            pinColor: r._pinColor || null,
            pinEmoji: r._pinEmoji || null,
            ficheiros: cpFicheiros,
          };
          customPins.push(pin);
          assignZoneToPin(pin); // set zone before placing
          placeCPin(pin);
        });
      }
      fitBounds();
      toast(
        `Sessão carregada: ${allData.length} registos, ${allData.filter((d) => d.ok).length} localizados.`,
        "ok",
      );
    });
    e.target.value = "";
  });

function readXlsx(file, cb) {
  const r = new FileReader();
  r.onload = (ev) => {
    try {
      const wb = XLSX.read(ev.target.result, { type: "array" });
      // Pass both rows (first sheet) AND the full wb for multi-sheet access
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
        defval: "",
      });
      cb(rows, wb);
    } catch (e) {
      toast("Erro ao ler ficheiro.", "err");
      console.error("readXlsx error:", e);
    }
  };
  r.readAsArrayBuffer(file);
}

// ══════════════════════════════════════════════════════════════
// PERITOS — dynamic lookup from external Excel/CSV
// ══════════════════════════════════════════════════════════════
let peritosDB = {}; // { 'PQ00678': { 'Nome': '...', 'Concelho': '...', ... } }
let peritosColumns = []; // column names in order (excluding 'Nº do Perito')

// Load peritos file
document
  .getElementById("peritos-input")
  .addEventListener("change", function (e) {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        let rows;
        if (f.name.endsWith(".csv")) {
          // Simple CSV parser
          const lines = ev.target.result.split("").filter((l) => l.trim());
          const headers = lines[0]
            .split(",")
            .map((h) => h.trim().replace(/^"|"$/g, ""));
          rows = lines.slice(1).map((line) => {
            const vals = line
              .split(",")
              .map((v) => v.trim().replace(/^"|"$/g, ""));
            const obj = {};
            headers.forEach((h, i) => (obj[h] = vals[i] || ""));
            return obj;
          });
        } else {
          const wb = XLSX.read(ev.target.result, { type: "array" });
          rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
            defval: "",
          });
        }
        buildPeritosDB(rows);
        document.getElementById("peritos-btn-label").textContent =
          `Peritos (${Object.keys(peritosDB).length})`;
        toast(`${Object.keys(peritosDB).length} peritos carregados.`, "ok");
      } catch (err) {
        toast("Erro ao ler ficheiro de peritos.", "err");
      }
    };
    if (f.name.endsWith(".csv")) reader.readAsText(f, "UTF-8");
    else reader.readAsArrayBuffer(f);
    e.target.value = "";
  });

function buildPeritosDB(rows) {
  peritosDB = {};
  if (!rows.length) return;
  // Find the key column (first column or one named 'Nº do Perito' / 'codigo' / 'id')
  const allCols = Object.keys(rows[0]);
  const keyCol =
    allCols.find((c) => /perito|código|codigo|nº|numero|id/i.test(c)) ||
    allCols[0];
  peritosColumns = allCols.filter((c) => c !== keyCol);
  rows.forEach((r) => {
    const key = (r[keyCol] || "").toString().trim().toUpperCase();
    if (key) peritosDB[key] = r;
  });
}

function showPerito(peritoNum, anchorEl) {
  if (!peritoNum) return;
  const key = peritoNum.trim().toUpperCase();
  const panel = document.getElementById("perito-panel");
  const fieldsEl = document.getElementById("perito-fields");
  const notFound = document.getElementById("perito-not-found");

  document.getElementById("perito-panel-num").textContent = key;

  const data = peritosDB[key];
  if (!data || !Object.keys(peritosDB).length) {
    fieldsEl.style.display = "none";
    notFound.style.display = Object.keys(peritosDB).length ? "block" : "none";
    if (!Object.keys(peritosDB).length) {
      fieldsEl.innerHTML = "";
      fieldsEl.style.display = "block";
      fieldsEl.innerHTML = `<div style="font-size:11px;color:var(--dim);text-align:center;padding:8px 0">
                    Carrega o ficheiro de peritos para ver mais informação.<br>
                    <span style="color:var(--blue);cursor:pointer;font-size:11px" onclick="document.getElementById('peritos-input').click()">→ Carregar agora</span>
                  </div>`;
    }
  } else {
    notFound.style.display = "none";
    fieldsEl.style.display = "flex";
    // Render ALL columns dynamically — works with any new columns added to Excel
    const cols = peritosColumns.length
      ? peritosColumns
      : Object.keys(data).filter((k) => k !== Object.keys(data)[0]);
    fieldsEl.innerHTML = cols
      .map((col) => {
        let val = (data[col] || "").toString().trim();
        if (!val) return "";
        // Auto-detect phone/email for clickable links
        let display = val;
        if (/^[\d\s\+\-\(\)]{7,}$/.test(val))
          display = `<a href="mailto:${val}" style="color:inherit;text-decoration:none">${val}</a>`;
        else if (/@/.test(val))
          display = `<a href="mailto:${val}" style="color:inherit;text-decoration:none">${val}</a>`;
        return `<div class="perito-field">
                    <div class="perito-field-label">${col}</div>
                    <div class="perito-field-value">${display}</div>
                  </div>`;
      })
      .filter(Boolean)
      .join("");
  }

  // Position panel near the clicked element
  const rect = anchorEl.getBoundingClientRect();
  const pw = 320,
    ph = 300;
  let left = rect.left;
  let top = rect.bottom + 6;
  if (left + pw > window.innerWidth - 16) left = window.innerWidth - pw - 16;
  if (top + ph > window.innerHeight - 16) top = rect.top - ph - 6;
  panel.style.left = left + "px";
  panel.style.top = top + "px";
  panel.classList.add("open");

  // Close on outside click
  setTimeout(() => {
    document.addEventListener("click", closePeritoOnOutside, {
      once: true,
    });
  }, 10);
}

function closePeritoOnOutside(e) {
  const panel = document.getElementById("perito-panel");
  if (!panel.contains(e.target)) closePeritoPanel();
  else
    document.addEventListener("click", closePeritoOnOutside, {
      once: true,
    });
}

function closePeritoPanel() {
  document.getElementById("perito-panel").classList.remove("open");
}

// ── Duplicate detection ───────────────────────────────────────
let _pendingRows = []; // rows waiting for user decision

function importWithDupCheck(newRows) {
  if (!allData.length) {
    // No existing data — import all directly
    allData = newRows;
    onDataLoaded();
    return;
  }
  // Build sets for fast lookup
  const existingCerts = new Set(allData.map((d) => d.cert).filter(Boolean));
  const existingAddrs = new Set(
    allData
      .map((d) => (d.morada + d.local).toLowerCase().trim())
      .filter(Boolean),
  );

  const clean = [],
    dups = [];
  newRows.forEach((r) => {
    const isDupCert = r.cert && existingCerts.has(r.cert);
    const isDupAddr =
      (r.morada + r.local).toLowerCase().trim() &&
      existingAddrs.has((r.morada + r.local).toLowerCase().trim());
    if (isDupCert || isDupAddr) {
      dups.push({ row: r, reason: isDupCert ? "cert" : "addr" });
    } else {
      clean.push(r);
    }
  });

  if (!dups.length) {
    // Merge without asking
    const baseIdx = allData.length;
    clean.forEach((r, i) => {
      r.idx = baseIdx + i;
    });
    allData = allData.concat(clean);
    onDataLoaded();
    toast(`${clean.length} registos importados, sem duplicados.`, "ok");
    return;
  }

  // Show modal
  _pendingRows = { clean, dups };
  showDupModal(dups, clean.length);
}

function showDupModal(dups, cleanCount) {
  document.getElementById("dup-modal-count").textContent =
    `${dups.length} duplicado(s) · ${cleanCount} novos sem conflito`;
  const list = document.getElementById("dup-modal-list");
  list.innerHTML = dups
    .map((d, i) => {
      const c = d.row.classe || "N/D";
      const bg = clr(c);
      const reason =
        d.reason === "cert" ? "Mesmo nº certificado" : "Mesma morada";
      // Find existing match
      const existing =
        d.reason === "cert"
          ? allData.find((x) => x.cert === d.row.cert)
          : allData.find(
              (x) =>
                (x.morada + x.local).toLowerCase() ===
                (d.row.morada + d.row.local).toLowerCase(),
            );
      return `<div class="dup-row">
                  <input type="checkbox" class="dup-check" id="dup-cb-${i}" checked>
                  <div class="dup-badge" style="background:${bg}">${c}</div>
                  <div class="dup-info">
                    <div class="dup-morada">${d.row.morada || "—"} · ${d.row.local || ""}</div>
                    <div class="dup-cert">${d.row.cert || "—"} · <span style="color:var(--red)">${reason}</span></div>
                    ${existing ? `<div class="dup-cert" style="color:var(--dim)">↳ Existente: ${existing.morada}</div>` : ""}
                  </div>
                  <span class="dup-tag new">Novo</span>
                </div>`;
    })
    .join("");
  document.getElementById("dup-modal-overlay").classList.add("open");
}

function dupAcceptChecked() {
  const { clean, dups } = _pendingRows;
  const accepted = dups
    .filter((_, i) => {
      const cb = document.getElementById(`dup-cb-${i}`);
      return cb && cb.checked;
    })
    .map((d) => d.row);
  document.getElementById("dup-modal-overlay").classList.remove("open");
  const toAdd = clean.concat(accepted);
  const baseIdx = allData.length;
  toAdd.forEach((r, i) => {
    r.idx = baseIdx + i;
  });
  allData = allData.concat(toAdd);
  onDataLoaded();
  toast(
    `${toAdd.length} registos importados (${accepted.length} duplicados aceites).`,
    "ok",
  );
}

function dupRejectAll() {
  const { clean } = _pendingRows;
  document.getElementById("dup-modal-overlay").classList.remove("open");
  const baseIdx = allData.length;
  clean.forEach((r, i) => {
    r.idx = baseIdx + i;
  });
  allData = allData.concat(clean);
  onDataLoaded();
  toast(`${clean.length} registos importados, duplicados ignorados.`, "ok");
}

function onDataLoaded() {
  filtered = [...allData];
  document.getElementById("empty-state").style.display = "none";
  buildChips();
  buildConsultorChips();
  renderList();
  updatePill();
  updateUngeoTab();
  refreshAllConsultorSelects(); // always repopulate consultant dropdowns
  document.getElementById("btn-geo").disabled = false;
  document.getElementById("btn-save").disabled = false;
  const bsa = document.getElementById("btn-save-arrow");
  if (bsa) bsa.disabled = false;
  document.getElementById("btn-report").disabled = false;
  const ra = document.getElementById("btn-report-arrow");
  if (ra) ra.disabled = false;
  autoSaveLocal();
}

// ═══════════════════════════════════════════════════════════════
// GEOCODING
// ═══════════════════════════════════════════════════════════════
async function startGeocoding() {
  if (geocoding) {
    toast("Geocodificação já em curso…", "inf");
    return;
  }
  geocoding = true;
  document.getElementById("btn-geo").disabled = true;
  document.getElementById("prog-wrap").style.display = "block";

  const toProcess = allData.filter((d) => !d.ok && !d.fail && !d.manual);
  const total = allData.length;
  let done = allData.filter((d) => d.ok || d.fail || d.manual).length;
  setProgress(done, total);

  for (let i = 0; i < toProcess.length; i++) {
    const d = toProcess[i];
    setProgLbl(`A geocodificar ${i + 1} / ${toProcess.length}…`);
    try {
      const c = await geocode(d);
      if (c) {
        d.lat = c.lat;
        d.lng = c.lng;
        d.ok = true;
        d.fail = false;
        placeMarker(d);
      } else {
        d.fail = true;
      }
    } catch (e) {
      d.fail = true;
    }
    done++;
    setProgress(done, total);
    renderList();
    if (i < toProcess.length - 1) await sleep(350);
  }

  geocoding = false;
  document.getElementById("btn-geo").disabled = false;
  setProgLbl(
    `✓ Concluído — ${allData.filter((d) => d.ok || d.manual).length} localizados`,
  );
  fitBounds();
  updateUngeoTab();
  autoSaveLocal();
  toast(
    `Concluído: ${allData.filter((d) => d.ok).length} / ${total} localizados automaticamente.`,
    "ok",
  );
}

async function geocode(d) {
  // Tentativa 1: morada + localidade + Madeira
  let r = await photon(
    [d.morada, d.local, "Madeira", "Portugal"].filter(Boolean).join(", "),
  );
  if (r) return r;
  await sleep(300);
  // Tentativa 2: morada + concelho
  r = await photon(
    [d.morada, d.conc, "Madeira", "Portugal"].filter(Boolean).join(", "),
  );
  if (r) return r;
  await sleep(300);
  // Tentativa 3: só o nome da rua sem número (remove tudo a partir do primeiro dígito no fim)
  const ruaSemNum = d.morada
    .replace(/[,\s]+[\d].*$/, "")
    .replace(/\s+n\.?[oº°].*$/i, "")
    .trim();
  if (ruaSemNum && ruaSemNum !== d.morada) {
    r = await photon(
      [ruaSemNum, d.local, "Madeira", "Portugal"].filter(Boolean).join(", "),
    );
    if (r) return r;
    await sleep(300);
  }
  return null;
}

// Photon (Komoot/OSM)
// SOLUÇÃO DEFINITIVA: substituir vírgulas por espaços na query.
// O Firefox em file:// descodifica %2C → , antes de enviar, e o Photon rejeita vírgulas literais.
// O Photon aceita termos separados por espaço exactamente da mesma forma.
async function photon(query) {
  // REGRAS:
  // 1. lang=pt → 400 (Photon só aceita: default, de, en, fr) — REMOVIDO
  // 2. vírgulas no q → 400 em file:// (Firefox descodifica %2C → ,) — REMOVIDAS
  // 3. URLSearchParams codifica espaços como + → Photon aceita
  // 4. lon/lat/zoom: bias geográfico para Madeira
  try {
    const q = query
      .replace(/,/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    const url =
      "https://photon.komoot.io/api/?" +
      new URLSearchParams({
        q: q,
        limit: "1",
        lon: "-16.9141",
        lat: "32.6501",
        zoom: "13",
      });
    const r = await fetch(url);
    if (!r.ok) {
      console.warn("Photon", r.status, q);
      return null;
    }
    const j = await r.json();
    if (!j.features?.length) return null;
    const [lng, lat] = j.features[0].geometry.coordinates;
    if (lng < -17.3 || lng > -16.4 || lat < 32.3 || lat > 33.1) return null;
    return { lat, lng };
  } catch (e) {
    console.warn("Photon err:", e);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
// MANUAL PLACEMENT
// ═══════════════════════════════════════════════════════════════
function manualPlace(idx, lat, lng) {
  const d = allData[idx];
  d.lat = lat;
  d.lng = lng;
  d.ok = true;
  d.fail = false;
  d.manual = true;
  placeMarker(d);
  renderList();
  updateUngeoTab();
  autoSaveLocal();
  toast(`📍 "${d.morada}" posicionado manualmente.`, "ok");
}
async function regeocodePin(idx) {
  const d = allData[idx];
  if (!d) return;
  const btn = document.getElementById("pop-regeo-btn");
  if (btn) {
    btn.textContent = "⏳";
    btn.disabled = true;
  }
  toast("A geolocalizar...", "inf");

  // Reutiliza exactamente a mesma lógica do geocode(d) já existente
  const c = await geocode(d);
  if (c) {
    d.lat = c.lat;
    d.lng = c.lng;
    d.ok = true;
    d.fail = false;
    d.manual = false;
    assignZoneToPin(d);
    placeMarker(d);
    map.setView([d.lat, d.lng], 17, { animate: true });
    renderList();
    updateUngeoTab();
    autoSaveLocal();
    toast(`📍 ${d.morada} relocalizado!`, "ok");
  } else {
    d.fail = true;
    toast(
      "Não foi possível geolocalizar. Corrige a morada e tenta de novo.",
      "err",
    );
  }

  if (btn) {
    btn.textContent = "📍 Geolocalizar";
    btn.disabled = false;
  }
}

// ═══════════════════════════════════════════════════════════════
// MARKERS
// ═══════════════════════════════════════════════════════════════
function pinSVG(cls, manual) {
  const c = clr(cls),
    l = (cls || "?").trim(),
    fs = l.length > 2 ? 7 : 10;
  const stroke = manual ? "#4ac8f0" : "none";
  return `<svg viewBox="0 0 32 40" width="32" height="40" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 0C7.16 0 0 7.16 0 16c0 12 14.18 23.4 15.34 24.24.2.14.73.14.93 0C17.43 39.4 32 28 32 16 32 7.16 24.84 0 16 0z" fill="${c}" opacity=".95" stroke="${stroke}" stroke-width="2"/>
          <circle cx="16" cy="16" r="9.5" fill="rgba(0,0,0,.2)"/>
          <text x="16" y="20.5" text-anchor="middle" font-family="'Syne',sans-serif" font-size="${fs}" font-weight="800" fill="#0d0f14">${l}</text>
        </svg>`;
}

function placeMarker(d) {
  // Remove existing marker if any
  if (lMarkers[d.idx]) {
    (window.markerCluster || map).removeLayer(lMarkers[d.idx]);
    delete lMarkers[d.idx];
  }

  const icon = L.divIcon({
    className: "pin-icon",
    html: pinSVG(d.classe, d.manual),
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -40],
  });
  const m = L.marker([d.lat, d.lng], { icon, draggable: true }).bindPopup(
    miniPopup(d),
    { maxWidth: 230 },
  );
  // Add to cluster group if available, else directly to map
  (window.markerCluster || map).addLayer(m);

  m.on("dragend", (e) => {
    const p = e.target.getLatLng();
    d.lat = p.lat;
    d.lng = p.lng;
    d.manual = true;
    assignZoneToPin(d);
    autoSaveLocal();
    toast("📍 Pin reposicionado.", "inf");
    m.setIcon(
      L.divIcon({
        className: "pin-icon",
        html: pinSVG(d.classe, true),
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40],
      }),
    );
    autoSaveLocal();
    toast("📍 Pin reposicionado.", "inf");
  });

  m.on("click", () => {
    setActive(d.idx);
    scrollToItem(d.idx);
  });
  m.on("popupopen", () => {
    const btn = document.getElementById(`mb-${d.idx}`);
    if (btn)
      btn.onclick = () => {
        map.closePopup();
        openPopup(d.idx);
      };
  });

  lMarkers[d.idx] = m;
}

function miniPopup(d) {
  const c = clr(d.classe);
  const hasExtra =
    d.comentarios ||
    d.proprietario ||
    (d.pipeline && d.pipeline !== "prospecto") ||
    (d.history && d.history.length);
  return `<div class="lf-pop">
          <span class="cls" style="background:${c}">${d.classe}</span>
          <div class="addr">${d.morada}</div>
          <div class="sub">${d.cert}</div>
          <div class="sub">${d.tipo} · ${d.estado}</div>
          ${d.manual ? '<div class="sub" style="color:var(--blue)">📍 posição manual</div>' : ""}
          ${d.pipeline && d.pipeline !== "prospecto" ? `<span style="font-size:9px;font-weight:700;color:${STAGE_COLOR[d.pipeline] || "#888"}">${STAGE_LABEL[d.pipeline] || ""}</span>` : ""}
          ${hasExtra ? `<div class="has-note">✏️ ${d.comentarios ? "notas " : ""} ${d.proprietario ? "proprietário " : ""} ${d.history && d.history.length ? d.history.length + " int." : ""}</div>` : ""}
          <button class="more" id="mb-${d.idx}">Ver detalhes →</button>
        </div>`;
}

function refreshMarkerPopup(d) {
  if (lMarkers[d.idx]) lMarkers[d.idx].setPopupContent(miniPopup(d));
}

function fitBounds() {
  const pts = allData
    .filter((d) => d.ok || d.manual)
    .map((d) => [d.lat, d.lng]);
  const cpPts = customPins.filter((p) => p.lat).map((p) => [p.lat, p.lng]);
  const all = [...pts, ...cpPts];
  if (!all.length) return;
  try {
    map.fitBounds(L.latLngBounds(all), { padding: [40, 40] });
  } catch (e) {}
}

// ═══════════════════════════════════════════════════════════════
// DRAG FROM LIST TO MAP
// ═══════════════════════════════════════════════════════════════
function startDrag(idx, e) {
  draggingIdx = idx;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", idx);
}

// ═══════════════════════════════════════════════════════════════
// FILTERS
// ═══════════════════════════════════════════════════════════════
function buildChips() {
  buildChipGroup(
    "chips-classe",
    [...new Set(allData.map((d) => d.classe))].sort(),
    "classe",
    (d) => d.classe,
  );
  buildChipGroup(
    "chips-estado",
    [...new Set(allData.map((d) => d.estado || "N/D"))].sort(),
    "estado",
    (d) => d.estado || "N/D",
  );
  buildChipGroup(
    "chips-tipo",
    [...new Set(allData.map((d) => d.tipo || "—"))].sort(),
    "tipo",
    (d) => d.tipo || "—",
  );
  buildChipGroup(
    "chips-contactado",
    PIPELINE_STAGES.map((s) => s.val),
    "pipeline",
    (d) => d.pipeline || "prospecto",
    PIPELINE_STAGES.map((s) => s.label),
  );
  document.getElementById("search").oninput = applyFilters;
}

function buildChipGroup(containerId, values, key, getter, labels) {
  activeSet[key] = new Set(values);
  const box = document.getElementById(containerId);
  box.innerHTML = "";
  values.forEach((v, i) => {
    const lbl = labels ? labels[i] : v || "(vazio)";
    const ch = document.createElement("div");
    ch.className = "chip";
    ch.textContent = lbl || "N/D";
    ch.dataset.val = v;
    if (key === "classe") {
      ch.style.cssText = `background:${clr(v)}2a;border-color:${clr(v)};color:${clr(v)}`;
    } else {
      ch.style.cssText = `background:var(--surf2);border-color:var(--bord);color:var(--txt)`;
    }
    ch.onclick = () => {
      if (activeSet[key].has(v)) {
        activeSet[key].delete(v);
        ch.classList.add("off");
      } else {
        activeSet[key].add(v);
        ch.classList.remove("off");
      }
      applyFilters();
    };
    box.appendChild(ch);
  });
}

function applyFilters() {
  const q = (document.getElementById("search").value || "").toLowerCase();
  const fCert = (document.getElementById("f-cert").value || "").toLowerCase();
  const fEmFrom = document.getElementById("f-em-from").value;
  const fEmTo = document.getElementById("f-em-to").value;
  const fValFrom = document.getElementById("f-val-from").value;
  const fValTo = document.getElementById("f-val-to").value;

  filtered = allData.filter((d) => {
    if (!activeSet.classe.has(d.classe)) return false;
    if (!activeSet.estado.has(d.estado || "N/D")) return false;
    if (!activeSet.tipo.has(d.tipo || "—")) return false;
    if (
      activeSet.pipeline &&
      !activeSet.pipeline.has(d.pipeline || "prospecto")
    )
      return false;
    if (
      activeSet.consultor &&
      activeSet.consultor.size &&
      !activeSet.consultor.has(d.consultor || "")
    )
      return false;
    // Zone filter — exclude items not in selected zone
    if (activeSetZone.size > 0 && !(d.zone && activeSetZone.has(d.zone)))
      return false;
    // Freguesia filter
    if (
      activeSetFreg.size > 0 &&
      !(d.lat && d.lng && pinInSelectedFreg(d.lat, d.lng))
    )
      return false;
    if (
      fCert &&
      !d.cert.toLowerCase().includes(fCert) &&
      !d.artM.toLowerCase().includes(fCert)
    )
      return false;
    if (
      q &&
      !d.morada.toLowerCase().includes(q) &&
      !d.cert.toLowerCase().includes(q) &&
      !d.local.toLowerCase().includes(q) &&
      !d.artM.toLowerCase().includes(q)
    )
      return false;
    if (fEmFrom || fEmTo) {
      const em = isoDate(d.emissao);
      if (fEmFrom && em && em < fEmFrom) return false;
      if (fEmTo && em && em > fEmTo) return false;
    }
    if (fValFrom || fValTo) {
      const vl = isoDate(d.validade);
      if (fValFrom && vl && vl < fValFrom) return false;
      if (fValTo && vl && vl > fValTo) return false;
    }
    return true;
  });

  renderList();
  const vis = new Set(filtered.map((d) => d.idx));
  const cl = window.markerCluster || map;

  // SCE pins — show/hide based on filtered set
  Object.entries(lMarkers).forEach(([idx, m]) => {
    if (vis.has(parseInt(idx))) {
      if (!cl.hasLayer(m)) cl.addLayer(m);
    } else {
      if (cl.hasLayer(m)) cl.removeLayer(m);
    }
  });

  // Custom pins — always controlled here (not in applyFilters patch)
  if (window.cpinMarkers) {
    Object.entries(cpinMarkers).forEach(([id, m]) => {
      const p = customPins.find((p) => String(p.id) === String(id));
      if (!p) return;
      const passesZone =
        activeSetZone.size === 0 || (p.zone && activeSetZone.has(p.zone));
      const passesFreg =
        activeSetFreg.size === 0 ||
        (p.lat && p.lng && pinInSelectedFreg(p.lat, p.lng));
      // Remove from both layers then re-add if passes (avoids MarkerCluster hasLayer bug)
      cl.removeLayer(m);
      map.removeLayer(m);
      if (passesZone && passesFreg) cl.addLayer(m);
    });
  }
}

function isoDate(s) {
  if (!s) return null;
  // Supports YYYY/MM/DD or YYYY-MM-DD
  return s.replace(/\//g, "-");
}

function resetFilters() {
  ["classe", "estado", "tipo"].forEach((k) => {
    activeSet[k] = new Set(
      allData.map((d) => {
        if (k === "classe") return d.classe;
        if (k === "estado") return d.estado || "N/D";
        return d.tipo || "—";
      }),
    );
  });
  activeSet.pipeline = new Set([
    "prospecto",
    "contactado",
    "reuniao",
    "negociacao",
    "angariado",
    "perdido",
    "nao_angariavel",
    "",
  ]);
  activeSet.consultor = new Set();
  // Reset zone filter
  activeSetZone.clear();
  document.querySelectorAll(".chip").forEach((c) => c.classList.remove("off"));
  ["f-cert", "f-em-from", "f-em-to", "f-val-from", "f-val-to"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.getElementById("search").value = "";
  // Reset freguesia filter
  activeSetFreg.clear();
  document
    .querySelectorAll("#chips-freg .chip")
    .forEach((c) => c.classList.remove("off"));
  applyFilters();
}

// ═══════════════════════════════════════════════════════════════
// LIST RENDERING
// ═══════════════════════════════════════════════════════════════
function renderList() {
  const el = document.getElementById("cert-list");
  if (!filtered.length) {
    el.innerHTML =
      '<div style="padding:24px 16px;text-align:center;color:var(--dim);font-size:12px;">Sem resultados.</div>';
    return;
  }
  el.innerHTML = filtered
    .map((d) => {
      const c = clr(d.classe);
      const geo = d.manual
        ? '<span class="geo-dot geo-manual" title="Manual"></span>'
        : d.ok
          ? '<span class="geo-dot geo-ok"></span>'
          : d.fail
            ? '<span class="geo-dot geo-fail"></span>'
            : '<span class="geo-dot geo-pend"></span>';
      const sc = (d.estado || "").toLowerCase().startsWith("v")
        ? "s-ok"
        : "s-exp";
      const ungeo = !d.ok && !d.manual;
      const hasExtra =
        d.comentarios || d.proprietario || d.contactado
          ? '<span style="color:var(--blue);font-size:10px;margin-left:2px">✏️</span>'
          : "";
      return `<div class="ci${d.idx === activeIdx ? " active" : ""}${ungeo ? " ungeo" : ""}" data-idx="${d.idx}" onclick="onItem(${d.idx})">
            ${ungeo ? `<div class="ci-drag" draggable="true" ondragstart="startDrag(${d.idx},event)" title="Arrasta para o mapa" onclick="event.stopPropagation()">⠿</div>` : ""}
            <div class="ci-badge" style="background:${c}">${d.classe}</div>
            <div class="ci-info">
              <div class="ci-addr">${d.morada || "—"}${hasExtra}</div>
              <div class="ci-meta">${geo}${d.cert}</div>
              <span class="ci-status ${sc}">${d.estado || "N/D"}</span>
            </div>
          </div>`;
    })
    .join("");
}

function updateUngeoTab() {
  const ungeo = allData.filter((d) => !d.ok && !d.manual);
  const tab = document.getElementById("tab-ungeo");
  tab.style.display = ungeo.length ? "" : "none";
  tab.textContent = `Sem local (${ungeo.length})`;

  const el = document.getElementById("ungeo-list");
  if (!ungeo.length) {
    el.innerHTML =
      '<div style="padding:24px 16px;text-align:center;color:var(--acc);font-size:12px;">✓ Todos os certificados têm localização!</div>';
    return;
  }
  el.innerHTML = ungeo
    .map((d) => {
      const c = clr(d.classe);
      return `<div class="ci ungeo" data-idx="${d.idx}" onclick="onItem(${d.idx})">
            <div class="ci-drag" draggable="true" ondragstart="startDrag(${d.idx},event)" title="Arrasta para o mapa" onclick="event.stopPropagation()">⠿</div>
            <div class="ci-badge" style="background:${c}">${d.classe}</div>
            <div class="ci-info">
              <div class="ci-addr">${d.morada || "—"}</div>
              <div class="ci-meta">${d.cert}</div>
              <span class="ci-status s-exp">SEM LOCAL</span>
            </div>
          </div>`;
    })
    .join("");
}

function onItem(idx) {
  const d = allData[idx];
  setActive(idx);
  openPopup(idx);
  if (d.ok || d.manual) {
    map.setView([d.lat, d.lng], 17, { animate: true });
    lMarkers[idx]?.openPopup();
  }
}

function setActive(idx) {
  activeIdx = idx;
  renderList();
}
function scrollToItem(idx) {
  document
    .querySelector(`[data-idx="${idx}"]`)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}
function updatePill() {
  const total = allData.length + customPins.length;
  document.getElementById("stats-pill").innerHTML = `<b>${total}</b> imóveis`;
}

// ═══════════════════════════════════════════════════════════════
// POPUP
// ═══════════════════════════════════════════════════════════════
function openPopup(idx) {
  currentPopIdx = idx;
  const d = allData[idx];
  const c = clr(d.classe);
  document.getElementById("pop-badge").textContent = d.classe;
  document.getElementById("pop-badge").style.background = c;
  document.getElementById("pop-num").textContent =
    d.cert + (d.manual ? " · 📍 posição manual" : "");
  const popAddr = document.getElementById("pop-addr");
  popAddr.textContent = [d.morada, d.local, d.conc].filter(Boolean).join(", ");
  popAddr.title = "Clica para editar a morada";
  popAddr.style.cursor = "pointer";
  popAddr.onclick = function () {
    if (currentPopIdx === null) return;
    const d = allData[currentPopIdx];
    const input = document.createElement("input");
    input.value = d.morada || "";
    input.style.cssText =
      "width:100%;font-size:inherit;font-family:inherit;font-weight:inherit;" +
      "background:var(--s3);border:1px solid var(--ind);border-radius:4px;padding:2px 6px;color:var(--t1);outline:none;";

    function save() {
      const novo = input.value.trim();
      if (novo !== d.morada) {
        d.morada = novo;
        refreshMarkerPopup(d);
        autoSaveLocal();
      }
      popAddr.textContent = [d.morada, d.local, d.conc]
        .filter(Boolean)
        .join(", ");
      popAddr.style.borderBottom = "";
    }

    input.onblur = save;
    input.onkeydown = function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        input.blur();
      }
      if (e.key === "Escape") {
        input.value = d.morada;
        input.blur();
      }
    };

    popAddr.textContent = "";
    popAddr.appendChild(input);
    input.focus();
    input.select();
  };
  // Botão re-geolocalizar
  const regeoBtn = document.getElementById("pop-regeo-btn");
  if (regeoBtn) {
    regeoBtn.onclick = () => regeocodePin(idx);
    regeoBtn.textContent = "📍 Geolocalizar";
    regeoBtn.disabled = false;
  }

  // SCE fields
  const fields = [
    { l: "Tipo", v: d.tipo, key: "tipo" },
    { l: "Estado", v: d.estado, key: "estado" },
    { l: "Data de Emissão", v: d.emissao, key: "emissao" },
    { l: "Data de Validade", v: d.validade, key: "validade" },
    { l: "Freguesia", v: d.freg, key: "freg" },
    { l: "Perito", v: d.perito, key: "perito", isPerito: true },
    { l: "Art. Matricial", v: d.artM || "", key: "artM" },
    { l: "Fracção", v: d.frac || "", key: "frac" },
    {
      l: "Conservatória",
      v: d.conserv || "",
      key: "conserv",
      full: true,
    },
    { l: "Sob o Nº", v: d.sobN || "", key: "sobN" },
  ];
  document.getElementById("pop-grid").innerHTML = fields
    .map((f) => {
      const val = f.v !== undefined && f.v !== null && f.v !== "—" ? f.v : "";
      const fieldId = `sce-f-${(f.key || f.l).replace(/[^a-z0-9]/gi, "-")}`;
      if (f.isPerito && f.v) {
        return `<div class="pf${f.full ? " full" : ""}"><label>${f.l}</label>
              <div style="display:flex;align-items:center;gap:5px">
                <input class="filt-input" value="${val}" style="flex:1;font-size:11px"
                  onchange="updateSCEField('${f.key}',this.value)">
                <span class="perito-btn" onclick="showPerito('${f.v}',this)">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r=".5" fill="currentColor" stroke-width="3"/></svg>
                  ${f.v}
                </span>
              </div></div>`;
      }
      return `<div class="pf${f.full ? " full" : ""}"><label>${f.l}</label>
            <input class="filt-input" value="${val.toString().replace(/"/g, "&quot;")}"
              style="width:100%;font-size:11px"
              onchange="updateSCEField('${f.key}',this.value)"></div>`;
    })
    .join("");
  document.getElementById("pop-link").href =
    `https://www.sce.pt/pesquisa-certificados/?nrcertificado=${d.cert}`;

  // Extra fields
  // Refresh consultor select with current list then set value
  refreshAllConsultorSelects();
  document.getElementById("ex-consultor").value = d.consultor || "";
  document.getElementById("ex-proprietario").value = d.proprietario || "";
  document.getElementById("ex-contacto").value = d.contacto || "";
  document.getElementById("ex-data-contacto").value = d.dataContacto || "";
  document.getElementById("ex-interesse").value = d.interesse || "";
  document.getElementById("ex-comentarios").value = d.comentarios || "";
  setPipelineUI(d.pipeline || "prospecto");

  // Zone display (read-only, auto-assigned)
  const _scezone = d.zone ? zones.find((z) => z.id === d.zone) : null;
  const _sceZoneName = document.getElementById("ex-zona-name");
  const _sceZoneDot = document.getElementById("ex-zona-dot");
  if (_sceZoneName && _sceZoneDot) {
    if (_scezone) {
      _sceZoneName.textContent = _scezone.name;
      _sceZoneName.style.color = _scezone.color;
      _sceZoneDot.style.background = _scezone.color;
    } else {
      _sceZoneName.textContent = "Sem zona atribuída";
      _sceZoneName.style.color = "var(--t3)";
      _sceZoneDot.style.background = "var(--t4)";
    }
  }

  // History
  renderHistoryLog(d);

  // Files
  renderFiles(d);

  // Always open on first tab
  setPopTab("sce");
  // Show delete button (was permanently hidden — bug fix)
  const delBtn = document.getElementById("pop-del-btn");
  if (delBtn) delBtn.style.display = "";
  document.getElementById("overlay").classList.add("open");
}

function setPopTab(name) {
  const names = ["sce", "extra", "history", "files"];
  // Verificar estado do scraper ao abrir o tab
  checkScraperHealth().then((online) => {
    const dot = document.getElementById("scraper-dot");
    const label = document.getElementById("scraper-label");
    if (dot && label) {
      dot.style.background = online ? "var(--green)" : "var(--red)";
      label.textContent = online
        ? "Scraper online — imovirtual · supercasa · casayes"
        : "Scraper offline — iniciar com: uvicorn scraper_api:app --port 8765";
    }
  });
  // Only target tabs inside the SCE popup
  document.querySelectorAll("#overlay .pop-tab").forEach((t, i) => {
    t.classList.toggle("active", names[i] === name);
  });
  names.forEach((n) => {
    const el = document.getElementById("poptab-" + n);
    if (el) el.classList.toggle("active", n === name);
  });
}

// Update SCE pin field directly (for editable cert fields)
function updateSCEField(key, value) {
  if (currentPopIdx === null) return;
  const d = allData[currentPopIdx];
  if (key && key in d) {
    d[key] = value;
    refreshMarkerPopup(d);
    autoSaveLocal();
  }
}

function closePopup() {
  document.getElementById("overlay").classList.remove("open");
}
function maybeClose(e) {
  if (e.target === document.getElementById("overlay")) closePopup();
}

function deleteSCEPin() {
  if (currentPopIdx === null) return;
  const d = allData[currentPopIdx];
  if (
    !confirm(`Remover o pin "${d.morada}"?
      Esta acção não pode ser desfeita.`)
  )
    return;
  // Remove from map
  if (lMarkers[d.idx]) {
    (window.markerCluster || map).removeLayer(lMarkers[d.idx]);
    delete lMarkers[d.idx];
  }
  // Remove from data
  allData.splice(currentPopIdx, 1);
  // Re-index
  allData.forEach((item, i) => {
    item.idx = i;
  });
  currentPopIdx = null;
  closePopup();
  applyFilters();
  updatePill();
  updateUngeoTab();
  autoSaveLocal();
  toast("Pin removido.", "inf");
}

let _selectedContactado = "";
function selectContactado(el) {
  _selectedContactado = el.dataset.val;
  document.querySelectorAll(".copt").forEach((c) => {
    c.className = "copt";
    if (c.dataset.val === _selectedContactado)
      c.classList.add(
        "sel-" + _selectedContactado.toLowerCase().replace(" ", "-"),
      );
  });
}

function saveExtra() {
  if (currentPopIdx === null) return;
  const d = allData[currentPopIdx];
  d.consultor = document.getElementById("ex-consultor").value;
  d.proprietario = document.getElementById("ex-proprietario").value;
  d.contacto = document.getElementById("ex-contacto").value;
  d.pipeline = _selectedStage || d.pipeline || "prospecto";
  d.dataContacto = document.getElementById("ex-data-contacto").value;
  d.interesse = document.getElementById("ex-interesse").value;
  d.comentarios = document.getElementById("ex-comentarios").value;
  refreshMarkerPopup(d);
  autoSaveLocal();
  buildDashboard();
  applyFilters();
  toast("Informação extra guardada!", "ok");
}

// ── FILES ──────────────────────────────────────────────────────
function renderFiles(d) {
  const el = document.getElementById("files-list");
  if (!d.ficheiros?.length) {
    el.innerHTML =
      '<div style="color:var(--dim);font-size:11px;padding:8px 0;">Nenhum ficheiro associado.</div>';
    return;
  }
  el.innerHTML = d.ficheiros
    .map(
      (f, i) => `
          <div class="file-item">
            <div class="file-icon">${fileIcon(f.type)}</div>
            <div class="file-info">
              <div class="file-name">${f.name}</div>
              <div class="file-size">${formatSize(f.size)}</div>
            </div>
            <button class="btn btn-s" style="padding:3px 8px;font-size:10px" onclick="downloadFile(${currentPopIdx},${i})">⬇</button>
            <button class="file-del" onclick="removeFile(${currentPopIdx},${i})">×</button>
          </div>`,
    )
    .join("");
}

function fileIcon(type) {
  if (!type) return "📄";
  if (type.includes("pdf")) return "📕";
  if (type.includes("image")) return "🖼️";
  if (
    type.includes("excel") ||
    type.includes("spreadsheet") ||
    type.includes("xls")
  )
    return "📊";
  if (type.includes("word") || type.includes("doc")) return "📝";
  return "📄";
}
function formatSize(b) {
  if (!b) return "";
  return b > 1e6
    ? (b / 1e6).toFixed(1) + "MB"
    : b > 1e3
      ? (b / 1e3).toFixed(0) + "KB"
      : b + "B";
}

document
  .getElementById("file-attach-input")
  .addEventListener("change", attachFilesHandler);
function attachFilesHandler(e) {
  attachFiles(e);
}

async function attachFiles(e) {
  if (currentPopIdx === null) return;
  const d = allData[currentPopIdx];
  if (!d.ficheiros) d.ficheiros = [];
  const files = Array.from(e.target.files);
  for (const f of files) {
    const b64 = await toBase64(f);
    d.ficheiros.push({
      name: f.name,
      type: f.type,
      size: f.size,
      data: b64,
    });
  }
  renderFiles(d);
  autoSaveLocal();
  toast(`${files.length} ficheiro(s) associado(s).`, "ok");
  e.target.value = "";
}

function toBase64(file) {
  return new Promise((r) => {
    const rd = new FileReader();
    rd.onload = (e) => r(e.target.result.split(",")[1]);
    rd.readAsDataURL(file);
  });
}

function downloadFile(idx, fi) {
  const f = allData[idx].ficheiros[fi];
  const a = document.createElement("a");
  a.href = `data:${f.type};base64,${f.data}`;
  a.download = f.name;
  a.click();
}

function removeFile(idx, fi) {
  allData[idx].ficheiros.splice(fi, 1);
  renderFiles(allData[idx]);
  autoSaveLocal();
}

// ═══════════════════════════════════════════════════════════════
// SESSION SAVE / LOAD
// ═══════════════════════════════════════════════════════════════
// Legacy saveSession — redirects to new JSON save
function saveSession() {
  saveSessionJSON();
}

// ═══════════════════════════════════════════════════════════════
// CUSTOM PINS — pins livres, independentes dos certificados SCE
// ═══════════════════════════════════════════════════════════════
// customPins, cpinMarkers declared at top of script for early access
let addPinArmed = false; // map click mode
let editingCPinId = null; // id being edited in popup

function toggleAddPin() {
  addPinArmed = !addPinArmed;
  const btn = document.getElementById("btn-add-pin");
  const lbl = document.getElementById("btn-add-pin-label");
  if (addPinArmed) {
    btn.classList.add("armed");
    lbl.textContent = "Clica no mapa para colocar o pin  ·  ESC para cancelar";
    map.getContainer().style.cursor = "crosshair";
    // Prevent the button click from immediately placing a pin at button coords
    // by delaying armed state by one event loop tick
    addPinArmed = false; // temporarily disarm
    setTimeout(() => {
      addPinArmed = true;
    }, 100);
  } else {
    btn.classList.remove("armed");
    lbl.textContent = "Adicionar pin personalizado";
    map.getContainer().style.cursor = "";
  }
}

// ESC cancels add-pin mode
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && addPinArmed) toggleAddPin();
});

// Map click → place custom pin
window.addEventListener("DOMContentLoaded", () => {
  // We attach after map is ready — use a small delay
  setTimeout(() => {
    map.on("click", (e) => {
      if (!addPinArmed) return;
      toggleAddPin(); // disarm
      const id = "cp_" + Date.now();
      const pin = {
        id,
        lat: e.latlng.lat,
        lng: e.latlng.lng,
        morada: "",
        local: "",
        proprietario: "",
        contacto: "",
        contactado: "",
        interesse: "",
        notas: "",
      };
      customPins.push(pin);
      assignZoneToPin(pin); // set pin.zone before placing on map
      placeCPin(pin);
      openCPinPopup(id, true); // true = new pin, show form immediately
      autoSaveLocal();
    });
  }, 800);
});

// Colour + emoji options for custom pins
const CP_COLORS = [
  "#4ac8f0",
  "#f0c84a",
  "#f07a4a",
  "#c84af0",
  "#f04a7a",
  "#4af0a0",
  "#ffffff",
  "#888888",
];
const CP_EMOJIS = ["📍", "🏠", "🏢", "⭐", "🔑", "📌", "🏗️", "💡"];
const CP_DEFAULT_COLOR = "#4ac8f0";
const CP_DEFAULT_EMOJI = "📍";
let _cpColor = CP_DEFAULT_COLOR;
let _cpEmoji = CP_DEFAULT_EMOJI;

function buildAppearancePicker() {
  // Color wheel input
  const cw = document.getElementById("cp-color-wheel");
  if (cw) {
    cw.value = _cpColor.startsWith("#") ? _cpColor : "#" + _cpColor;
    cw.style.cssText =
      "width:26px;height:26px;border-radius:50%;border:2px solid var(--b2);padding:0;cursor:pointer;flex-shrink:0";
    cw.oninput = () => {
      _cpColor = cw.value;
      sc.querySelectorAll(".cp-color-swatch").forEach((x) =>
        x.classList.remove("selected"),
      );
      updatePinPreview();
    };
  }
  // Colour swatches (quick presets)
  const sc = document.getElementById("cp-color-swatches");
  sc.innerHTML = "";
  sc.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;align-items:center";
  CP_COLORS.forEach((c) => {
    const s = document.createElement("div");
    s.className = "cp-color-swatch" + (c === _cpColor ? " selected" : "");
    s.style.background = c;
    s.title = c;
    s.onclick = () => {
      _cpColor = c;
      if (cw) cw.value = c.startsWith("#") ? c : "#" + c;
      sc.querySelectorAll(".cp-color-swatch").forEach((x) =>
        x.classList.remove("selected"),
      );
      s.classList.add("selected");
      updatePinPreview();
    };
    sc.appendChild(s);
  });
  // Emoji options
  const se = document.getElementById("cp-emoji-opts");
  se.innerHTML = "";
  se.style.cssText = "display:flex;gap:4px;flex-wrap:wrap";
  CP_EMOJIS.forEach((e) => {
    const el = document.createElement("div");
    el.className = "cp-emoji-opt" + (e === _cpEmoji ? " selected" : "");
    el.textContent = e;
    el.onclick = () => {
      _cpEmoji = e;
      se.querySelectorAll(".cp-emoji-opt").forEach((x) =>
        x.classList.remove("selected"),
      );
      el.classList.add("selected");
      updatePinPreview();
    };
    se.appendChild(el);
  });
  updatePinPreview();
}

function updatePinPreview() {
  const prev = document.getElementById("cp-pin-preview");
  if (prev) prev.innerHTML = cpinSVG(_cpColor, _cpEmoji);
}

function onCPClasseChange() {
  const cls = document.getElementById("cp-classe").value;
  const wrap = document.getElementById("cp-appearance-wrap");
  const note = document.getElementById("cp-classe-note");
  if (cls) {
    wrap.style.display = "none";
    note.style.display = "block";
    note.textContent = `✓ O pin vai usar a cor e estilo da classe ${cls}`;
  } else {
    wrap.style.display = "block";
    note.style.display = "none";
  }
  updatePinPreview();
}

function cpinSVG(color, emoji) {
  // If a classe is set in the current editing pin, use SCE-style with letter label
  const c = (color || CP_DEFAULT_COLOR).startsWith("#")
    ? color || CP_DEFAULT_COLOR
    : "#" + (color || CP_DEFAULT_COLOR);
  const ico = emoji || CP_DEFAULT_EMOJI;
  return `<svg viewBox="0 0 32 40" width="32" height="40" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 0C7.16 0 0 7.16 0 16c0 12 14.18 23.4 15.34 24.24.2.14.73.14.93 0C17.43 39.4 32 28 32 16 32 7.16 24.84 0 16 0z"
                  fill="${c}" opacity=".95"/>
                <text x="16" y="22" text-anchor="middle" font-size="13" font-family="sans-serif">${ico}</text>
              </svg>`;
}

function cpinSVGForPin(pin) {
  // When a classe is set, render like an SCE pin (letter + class colour)
  if (pin.classe) {
    const c = clr(pin.classe);
    const lbl = pin.classe.trim();
    const fs = lbl.length > 2 ? 7 : 10;
    return `<svg viewBox="0 0 32 40" width="32" height="40" xmlns="http://www.w3.org/2000/svg">
                  <path d="M16 0C7.16 0 0 7.16 0 16c0 12 14.18 23.4 15.34 24.24.2.14.73.14.93 0C17.43 39.4 32 28 32 16 32 7.16 24.84 0 16 0z"
                    fill="${c}" opacity=".95" stroke="#4ac8f0" stroke-width="1.5"/>
                  <circle cx="16" cy="16" r="9.5" fill="rgba(0,0,0,.2)"/>
                  <text x="16" y="20.5" text-anchor="middle" font-family="'Syne',sans-serif"
                    font-size="${fs}" font-weight="800" fill="#0d0f14">${lbl}</text>
                </svg>`;
  }
  return cpinSVG(
    pin.pinColor || CP_DEFAULT_COLOR,
    pin.pinEmoji || CP_DEFAULT_EMOJI,
  );
}

function placeCPin(pin) {
  if (cpinMarkers[pin.id]) {
    (window.markerCluster || map).removeLayer(cpinMarkers[pin.id]);
  }
  const icon = L.divIcon({
    className: pin.classe ? "pin-icon" : "cpin-icon",
    html: cpinSVGForPin(pin),
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -42],
  });
  const m = L.marker([pin.lat, pin.lng], { icon, draggable: true });
  // Zone guard — only add to map if no zone filter OR pin is in a selected zone
  const _cpPassesZone =
    activeSetZone.size === 0 || (pin.zone && activeSetZone.has(pin.zone));
  if (_cpPassesZone) (window.markerCluster || map).addLayer(m);
  m.bindPopup(cpinMiniPopup(pin), { maxWidth: 230 });
  m.on("dragend", (e) => {
    pin.lat = e.target.getLatLng().lat;
    pin.lng = e.target.getLatLng().lng;
    assignZoneToPin(d);
    autoSaveLocal();
    toast("📍 Pin reposicionado.", "inf");
  });
  m.on("click", () => {
    // Show mini-popup first (same as SCE pins) — full detail via button
    setActiveCPin(pin.id);
  });
  m.on("popupopen", () => {
    const btn = document.getElementById("cpmb-" + pin.id);
    if (btn)
      btn.onclick = () => {
        map.closePopup();
        openCPinPopup(pin.id, false);
      };
  });
  cpinMarkers[pin.id] = m;
}

// ── Tab switcher for custom pin popup ──────────────────────────
function setCPinTab(name) {
  const tabs = document.querySelectorAll("#cpop-popup .pop-tab");
  const panels = ["cert", "extra", "aparencia", "history", "files"];
  tabs.forEach((t, i) => t.classList.toggle("active", panels[i] === name));
  panels.forEach((p) => {
    const el = document.getElementById("cptab-" + p);
    if (el) el.classList.toggle("active", p === name);
  });
  // Verificar estado do scraper ao abrir o tab
  checkScraperHealth().then((online) => {
    const dot = document.getElementById("scraper-dot");
    const label = document.getElementById("scraper-label");
    if (dot && label) {
      dot.style.background = online ? "var(--green)" : "var(--red)";
      label.textContent = online
        ? "Scraper online — imovirtual · supercasa · casayes"
        : "Scraper offline — iniciar com: uvicorn scraper_api:app --port 8765";
    }
  });
  // Rebuild appearance picker when switching to aparencia tab
  if (name === "aparencia") {
    buildAppearancePicker();
    onCPClasseChange();
  }
}

let _cpStage = "prospecto";

function selectCPStage(el) {
  _cpStage = el.dataset.stage;
  document.querySelectorAll("#cp-pipeline .ps-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.stage === _cpStage);
  });
}

function setCPStageUI(stage) {
  _cpStage = stage || "prospecto";
  document.querySelectorAll("#cp-pipeline .ps-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.stage === _cpStage);
  });
}

function cpinMiniPopup(pin) {
  const badge = pin.classe
    ? `<span class="cls" style="background:${clr(pin.classe)}">${pin.classe}</span>`
    : `<span class="cls" style="background:#4ac8f0">📍</span>`;
  const label = pin.morada || pin.notas || "Pin personalizado";
  const stageLabel =
    pin.pipeline && pin.pipeline !== "prospecto"
      ? STAGE_LABEL[pin.pipeline] || ""
      : "";
  const sub = [pin.proprietario, stageLabel].filter(Boolean).join(" · ");
  const histCount = (pin.history || []).length;
  return `<div class="lf-pop">
                ${badge}
                <div class="addr">${label}</div>
                ${pin.local ? `<div class="sub">${pin.local}</div>` : ""}
                ${sub ? `<div class="sub" style="color:${STAGE_COLOR[pin.pipeline] || "var(--dim)"}">${sub}</div>` : ""}
                ${pin.notas ? `<div class="has-note">✏️ ${pin.notas.slice(0, 40)}${pin.notas.length > 40 ? "…" : ""}</div>` : ""}
                ${histCount ? `<div class="has-note">🗓 ${histCount} interação${histCount > 1 ? "ões" : ""}</div>` : ""}
                <button class="more" id="cpmb-${pin.id}">Ver / editar →</button>
              </div>`;
}

function openCPinPopup(id, isNew) {
  const pin = customPins.find((p) => p.id === id);
  if (!pin) return;
  editingCPinId = id;
  _cpContactado = pin.contactado || "";

  // Header
  document.getElementById("cpop-addr-display").textContent = pin.morada
    ? [pin.morada, pin.local].filter(Boolean).join(", ")
    : "(sem morada)";
  document.getElementById("cpop-num").textContent = isNew
    ? "✨ Novo pin personalizado"
    : "Pin personalizado";

  // Tab 1 — Imóvel
  document.getElementById("cp-morada").value = pin.morada || "";
  document.getElementById("cp-local").value = pin.local || "";
  document.getElementById("cp-freg").value = pin.freg || "";
  document.getElementById("cp-conc").value = pin.conc || "";
  document.getElementById("cp-artM").value = pin.artM || "";
  document.getElementById("cp-frac").value = pin.frac || "";
  document.getElementById("cp-conserv").value = pin.conserv || "";
  document.getElementById("cp-sobN").value = pin.sobN || "";
  document.getElementById("cp-cert").value = pin.cert || "";
  document.getElementById("cp-classe").value = pin.classe || "";
  // Perito field + lookup button — label shows the perito number like SCE pins
  const cpPeritoInput = document.getElementById("cp-perito");
  if (cpPeritoInput) cpPeritoInput.value = pin.perito || "";
  const cpPeritoBtn = document.getElementById("cp-perito-btn");
  if (cpPeritoBtn) {
    cpPeritoBtn.style.display = pin.perito ? "" : "none";
    // Set label to perito number (last text node)
    const lastNode = cpPeritoBtn.childNodes[cpPeritoBtn.childNodes.length - 1];
    if (lastNode && lastNode.nodeType === 3)
      lastNode.textContent = pin.perito || "";
  }

  // Tab 2 — Extra
  refreshAllConsultorSelects();
  document.getElementById("cp-consultor").value = pin.consultor || "";
  document.getElementById("cp-proprietario").value = pin.proprietario || "";
  document.getElementById("cp-contacto").value = pin.contacto || "";
  document.getElementById("cp-data-contacto").value = pin.dataContacto || "";
  document.getElementById("cp-interesse").value = pin.interesse || "";
  document.getElementById("cp-notas").value = pin.notas || "";
  setCPStageUI(pin.pipeline || pin.contactado || "prospecto");

  // Zone display (read-only, auto-assigned)
  const _cpzone = pin.zone ? zones.find((z) => z.id === pin.zone) : null;
  const _cpZoneName = document.getElementById("cp-zona-name");
  const _cpZoneDot = document.getElementById("cp-zona-dot");
  if (_cpZoneName && _cpZoneDot) {
    if (_cpzone) {
      _cpZoneName.textContent = _cpzone.name;
      _cpZoneName.style.color = _cpzone.color;
      _cpZoneDot.style.background = _cpzone.color;
    } else {
      _cpZoneName.textContent = "Sem zona atribuída";
      _cpZoneName.style.color = "var(--t3)";
      _cpZoneDot.style.background = "var(--t4)";
    }
  }

  // Tab 3 — History
  renderCPinHistoryLog(pin);

  // Tab 4 — Files
  renderCPinFiles(pin);

  // Appearance state — picker is built when user opens the Aparência tab
  _cpColor = pin.pinColor || CP_DEFAULT_COLOR;
  _cpEmoji = pin.pinEmoji || CP_DEFAULT_EMOJI;

  document.getElementById("cpop-del-btn").style.display = isNew
    ? "none"
    : "inline-flex";
  setCPinTab("cert");
  document.getElementById("cpop-overlay").classList.add("open");
}

function saveCPin() {
  const pin = customPins.find((p) => p.id === editingCPinId);
  if (!pin) return;
  // Tab 1
  pin.morada = document.getElementById("cp-morada").value;
  pin.local = document.getElementById("cp-local").value;
  pin.freg = document.getElementById("cp-freg").value;
  pin.conc = document.getElementById("cp-conc").value;
  pin.artM = document.getElementById("cp-artM").value;
  pin.frac = document.getElementById("cp-frac").value;
  pin.conserv = document.getElementById("cp-conserv").value;
  pin.sobN = document.getElementById("cp-sobN").value;
  pin.cert = document.getElementById("cp-cert").value;
  pin.classe = document.getElementById("cp-classe").value;
  pin.perito = document.getElementById("cp-perito")?.value || "";
  // Only save custom colour/emoji if no classe is set
  if (!pin.classe) {
    pin.pinColor = _cpColor;
    pin.pinEmoji = _cpEmoji;
  } else {
    pin.pinColor = null;
    pin.pinEmoji = null;
  }
  // Tab 2
  pin.consultor = document.getElementById("cp-consultor").value;
  pin.proprietario = document.getElementById("cp-proprietario").value;
  pin.contacto = document.getElementById("cp-contacto").value;
  pin.pipeline = _cpStage || pin.pipeline || "prospecto";
  pin.contactado = pin.pipeline; // keep for backwards compat
  pin.dataContacto = document.getElementById("cp-data-contacto").value;
  pin.interesse = document.getElementById("cp-interesse").value;
  pin.notas = document.getElementById("cp-notas").value;

  // Update header + marker
  document.getElementById("cpop-addr-display").textContent = pin.morada
    ? [pin.morada, pin.local].filter(Boolean).join(", ")
    : "(sem morada)";
  document.getElementById("cpop-num").textContent = "Pin personalizado";
  document.getElementById("cpop-del-btn").style.display = "inline-flex";
  // Refresh icon in case classe or appearance changed
  assignZoneToPin(pin); // update zone after position/class may have changed
  placeCPin(pin);
  if (cpinMarkers[pin.id])
    cpinMarkers[pin.id].setPopupContent(cpinMiniPopup(pin));
  autoSaveLocal();
  updatePill();
  toast("Pin guardado!", "ok");
}

function deleteCPin() {
  if (!editingCPinId) return;
  if (!confirm("Apagar este pin personalizado?")) return;
  const idx = customPins.findIndex((p) => p.id === editingCPinId);
  if (idx >= 0) customPins.splice(idx, 1);
  if (cpinMarkers[editingCPinId]) {
    (window.markerCluster || map).removeLayer(cpinMarkers[editingCPinId]);
    delete cpinMarkers[editingCPinId];
  }
  document.getElementById("cpop-overlay").classList.remove("open");
  editingCPinId = null;
  autoSaveLocal();
  updatePill();
  toast("Pin apagado.", "inf");
}

function setActiveCPin(pinId) {
  // Highlight in list and scroll — full popup opens via "Ver / editar" button
  const pin = customPins.find((p) => p.id === pinId);
  if (!pin) return;
  // Pan to pin
  if (pin.lat)
    map.setView([pin.lat, pin.lng], Math.max(map.getZoom(), 16), {
      animate: true,
    });
}

function maybeCClosePop(e) {
  if (e.target === document.getElementById("cpop-overlay"))
    document.getElementById("cpop-overlay").classList.remove("open");
}

// ── Custom pin history log ──────────────────────────────────────
function renderCPinHistoryLog(pin) {
  if (!pin.history) pin.history = [];
  const log = document.getElementById("cp-history-log");
  if (!log) return;
  if (!pin.history.length) {
    log.innerHTML =
      '<div style="color:var(--dim);font-size:11px;padding:8px 0 4px">Sem interações registadas.</div>';
    return;
  }
  log.innerHTML = pin.history
    .map(
      (e, i) => `
          <div class="history-entry">
            <div class="history-dot"></div>
            <div class="history-body">
              <div class="history-date">${e.date}</div>
              <div class="history-text">${e.text}</div>
            </div>
            <button class="history-del" onclick="deleteCPinHistoryEntry('${pin.id}',${i})" title="Apagar">×</button>
          </div>`,
    )
    .join("");
}

function addCPinHistoryEntry() {
  const pin = customPins.find((p) => p.id === editingCPinId);
  if (!pin) return;
  const inp = document.getElementById("cp-history-input");
  const text = inp.value.trim();
  if (!text) return;
  if (!pin.history) pin.history = [];
  const now = new Date();
  const dateStr =
    now.toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }) +
    " " +
    now.toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  pin.history.unshift({ date: dateStr, text });
  inp.value = "";
  renderCPinHistoryLog(pin);
  autoSaveLocal();
  toast("Interação registada.", "ok");
}

function deleteCPinHistoryEntry(pinId, entryIdx) {
  const pin = customPins.find((p) => p.id === pinId);
  if (!pin || !pin.history) return;
  pin.history.splice(entryIdx, 1);
  renderCPinHistoryLog(pin);
  autoSaveLocal();
}

// ── Custom pin file handling ─────────────────────────────────────
function renderCPinFiles(pin) {
  if (!pin.ficheiros) pin.ficheiros = [];
  const el = document.getElementById("cp-files-list");
  if (!pin.ficheiros.length) {
    el.innerHTML =
      '<div style="color:var(--dim);font-size:11px;padding:8px 0;">Nenhum ficheiro associado.</div>';
    return;
  }
  el.innerHTML = pin.ficheiros
    .map(
      (f, i) => `
                <div class="file-item">
                  <div class="file-icon">${fileIcon(f.type)}</div>
                  <div class="file-info">
                    <div class="file-name">${f.name}</div>
                    <div class="file-size">${formatSize(f.size)}</div>
                  </div>
                  <button class="btn btn-s" style="padding:3px 8px;font-size:10px" onclick="downloadCPinFile('${pin.id}',${i})">⬇</button>
                  <button class="file-del" onclick="removeCPinFile('${pin.id}',${i})">×</button>
                </div>`,
    )
    .join("");
}

async function attachCPinFiles(e) {
  const pin = customPins.find((p) => p.id === editingCPinId);
  if (!pin) return;
  if (!pin.ficheiros) pin.ficheiros = [];
  for (const f of Array.from(e.target.files)) {
    pin.ficheiros.push({
      name: f.name,
      type: f.type,
      size: f.size,
      data: await toBase64(f),
    });
  }
  renderCPinFiles(pin);
  autoSaveLocal();
  toast(`${e.target.files.length} ficheiro(s) associado(s).`, "ok");
  e.target.value = "";
}

function downloadCPinFile(pinId, fi) {
  const pin = customPins.find((p) => p.id === pinId);
  if (!pin) return;
  const f = pin.ficheiros[fi];
  const a = document.createElement("a");
  a.href = `data:${f.type};base64,${f.data}`;
  a.download = f.name;
  a.click();
}

function removeCPinFile(pinId, fi) {
  const pin = customPins.find((p) => p.id === pinId);
  if (!pin) return;
  pin.ficheiros.splice(fi, 1);
  renderCPinFiles(pin);
  autoSaveLocal();
}

// Auto-save to localStorage (without files to keep size small)
// autoSaveLocal — provided below

function tryRestoreAuto() {
  tryRestoreAutoFull();
}

// ═══════════════════════════════════════════════════════════════
// PROGRESS / UTILS
// ═══════════════════════════════════════════════════════════════
function setProgress(done, total) {
  document.getElementById("prog-fill").style.width =
    (total ? Math.round((done / total) * 100) : 0) + "%";
  document.getElementById("prog-cnt").textContent = `${done}/${total}`;
}
function setProgLbl(t) {
  document.getElementById("prog-lbl").textContent = t;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let _tt;
function toast(msg, type = "") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(_tt);
  _tt = setTimeout(() => t.classList.remove("show"), 4000);
}

// ══════════════════════════════════════════════════════════════
// FEATURE 2: EXPIRY ALERTS — pins with valve expiring soon
// ══════════════════════════════════════════════════════════════
// Parse date robustly — handles YYYY/MM/DD and YYYY-MM-DD
// Uses local date arithmetic to avoid UTC timezone shifts
function parseValidade(s) {
  if (!s || s === "NA" || s === "N/D") return null;
  const parts = s.replace(/\//g, "-").split("-");
  if (parts.length !== 3) return null;
  const [y, m, d] = parts.map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d); // local date, no UTC offset
}

function getExpiryClass(validadeStr) {
  const d = parseValidade(validadeStr);
  if (!d) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = (d - now) / 86400000;
  if (diffDays < 0) return "expired";
  if (diffDays < 180) return "critical"; // < 6 months
  if (diffDays < 365) return "warning"; // < 12 months
  return null;
}

function getExpiryDaysLabel(validadeStr) {
  const d = parseValidade(validadeStr);
  if (!d) return "";
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d - now) / 86400000);
  if (diffDays < 0) return `⚠️ Expirou há ${Math.abs(diffDays)} dias`;
  if (diffDays === 0) return "⚠️ Expira hoje!";
  if (diffDays < 30) return `⚠️ Expira em ${diffDays} dias`;
  if (diffDays < 60) return `⚠️ Expira em ${Math.round(diffDays / 7)} semanas`;
  const months = Math.round(diffDays / 30);
  return `Expira em ~${months} meses`;
}

// ══════════════════════════════════════════════════════════════
// FEATURE 5: PIPELINE STAGES
// ══════════════════════════════════════════════════════════════
const PIPELINE_STAGES = [
  { val: "prospecto", label: "Prospecto", color: "#7a7e94" },
  { val: "contactado", label: "Contactado", color: "#4ac8f0" },
  { val: "reuniao", label: "Reunião marcada", color: "#f5e642" },
  { val: "negociacao", label: "Em negociação", color: "#f5b942" },
  { val: "angariado", label: "Angariado", color: "#4af0a0" },
  { val: "perdido", label: "Perdido", color: "#f55c42" },
  { val: "nao_angariavel", label: "Não Angariável", color: "#888888" },
];
const STAGE_COLOR = Object.fromEntries(
  PIPELINE_STAGES.map((s) => [s.val, s.color]),
);
const STAGE_LABEL = Object.fromEntries(
  PIPELINE_STAGES.map((s) => [s.val, s.label]),
);

let _selectedStage = "";

function selectPipeline(el) {
  _selectedStage = el.dataset.stage;
  document.querySelectorAll("#popup-pipeline .ps-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.stage === _selectedStage);
  });
}

function setPipelineUI(stage) {
  _selectedStage = stage || "";
  document.querySelectorAll("#popup-pipeline .ps-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.stage === _selectedStage);
  });
}

function getStageBadgeHTML(stage) {
  if (!stage) return "";
  const color = STAGE_COLOR[stage] || "#888";
  const label = STAGE_LABEL[stage] || stage;
  return `<span class="pipeline-badge pb-${stage}" style="color:${color};border-color:${color};background:${color}18">${label}</span>`;
}

// ══════════════════════════════════════════════════════════════
// FEATURE 7: HISTORY LOG
// ══════════════════════════════════════════════════════════════
function renderHistoryLog(d) {
  const log = document.getElementById("history-log");
  if (!log) return;
  const entries = d.history || [];
  if (!entries.length) {
    log.innerHTML =
      '<div style="color:var(--dim);font-size:11px;padding:8px 0 4px">Sem interações registadas.</div>';
    return;
  }
  log.innerHTML = entries
    .map(
      (e, i) => `
          <div class="history-entry">
            <div class="history-dot"></div>
            <div class="history-body">
              <div class="history-date">${e.date}</div>
              <div class="history-text">${e.text}</div>
            </div>
            <button class="history-del" onclick="deleteHistoryEntry(${currentPopIdx},${i})" title="Apagar">×</button>
          </div>`,
    )
    .join("");
}

function addHistoryEntry() {
  if (currentPopIdx === null) return;
  const inp = document.getElementById("history-input");
  const text = inp.value.trim();
  if (!text) return;
  const d = allData[currentPopIdx];
  if (!d.history) d.history = [];
  const now = new Date();
  const dateStr =
    now.toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }) +
    " " +
    now.toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  d.history.unshift({ date: dateStr, text });
  inp.value = "";
  renderHistoryLog(d);
  autoSaveLocal();
  toast("Interação registada.", "ok");
}

function deleteHistoryEntry(idx, entryIdx) {
  const d = allData[idx];
  if (!d.history) return;
  d.history.splice(entryIdx, 1);
  renderHistoryLog(d);
  autoSaveLocal();
}

// ══════════════════════════════════════════════════════════════
// FEATURE 1: DASHBOARD
// ══════════════════════════════════════════════════════════════
function buildDashboard() {
  // Merge SCE pins + custom pins for unified metrics
  const all = [
    ...allData,
    ...customPins.map((p) => ({
      // normalise custom pin fields to match allData shape
      pipeline: p.pipeline || "prospecto",
      validade: p.validade || "",
      classe: p.classe || "N/D",
      consultor: p.consultor || "",
      morada: p.morada || "",
      comentarios: p.notas || "",
      history: p.history || [],
      idx: "cp_" + p.id,
    })),
  ];
  const total = all.length;
  if (!total) return;

  // KPIs
  const angariados = all.filter((d) => d.pipeline === "angariado").length;
  const emNegociacao = all.filter((d) => d.pipeline === "negociacao").length;
  const semContacto = all.filter(
    (d) => !d.pipeline || d.pipeline === "prospecto",
  ).length;
  const comNota = all.filter(
    (d) => d.comentarios || (d.history && d.history.length),
  ).length;

  // Expiry (only SCE pins have validade)
  const expExpired = allData.filter(
    (d) => getExpiryClass(d.validade) === "expired",
  ).length;
  const expCritical = allData.filter(
    (d) => getExpiryClass(d.validade) === "critical",
  ).length;
  const expWarning = allData.filter(
    (d) => getExpiryClass(d.validade) === "warning",
  ).length;

  // Pipeline funnel — all pins
  const funnelRows = PIPELINE_STAGES.map((s) => ({
    ...s,
    count: all.filter((d) => d.pipeline === s.val).length,
  }));
  const maxFunnel = Math.max(...funnelRows.map((r) => r.count), 1);

  // Classes
  const CC = {
    "A+": "#00c96e",
    A: "#52d162",
    B: "#a3d954",
    "B-": "#c4e044",
    C: "#f5e642",
    D: "#f5b942",
    E: "#f58c42",
    F: "#f55c42",
    G: "#d62b2b",
    "N/D": "#888",
  };
  const classCounts = {};
  all.forEach((d) => {
    classCounts[d.classe] = (classCounts[d.classe] || 0) + 1;
  });
  const maxClass = Math.max(...Object.values(classCounts), 1);

  // Expiry list — expired + next 12 months (SCE pins only, they have validade)
  const expirySoon = allData
    .filter((d) =>
      ["expired", "critical", "warning"].includes(getExpiryClass(d.validade)),
    )
    .sort((a, b) => {
      const da = parseValidade(a.validade),
        db = parseValidade(b.validade);
      return (db || new Date(0)) - (da || new Date(0));
    });
  document.getElementById("dash-content").innerHTML = `
          <div id="panel-dash-inner" style="padding:14px 16px;overflow-y:auto;height:calc(100vh - 54px)">
            <div class="dash-section">
              <div class="dash-section-title">Visão geral</div>
              <div class="dash-kpis">
                <div class="dash-kpi"><div class="dash-kpi-val">${total}</div><div class="dash-kpi-label">Total imóveis</div></div>
                <div class="dash-kpi blue"><div class="dash-kpi-val">${emNegociacao}</div><div class="dash-kpi-label">Em negociação</div></div>
                <div class="dash-kpi green"><div class="dash-kpi-val">${angariados}</div><div class="dash-kpi-label">Angariados</div></div>
                <div class="dash-kpi"><div class="dash-kpi-val">${semContacto}</div><div class="dash-kpi-label">Por prospectar</div></div>
              </div>
            </div>

            <div class="dash-section">
              <div class="dash-section-title">⚠️ Alertas de validade</div>
              <div style="display:flex;gap:6px;margin-bottom:10px">
                <div class="dash-kpi red" style="flex:1"><div class="dash-kpi-val">${expExpired}</div><div class="dash-kpi-label">Expirados</div></div>
                <div class="dash-kpi red" style="flex:1"><div class="dash-kpi-val">${expCritical}</div><div class="dash-kpi-label">&lt;6 meses</div></div>
                <div class="dash-kpi yellow" style="flex:1"><div class="dash-kpi-val">${expWarning}</div><div class="dash-kpi-label">&lt;12 meses</div></div>
              </div>
              <div class="expiry-list">
                ${
                  expirySoon.length
                    ? expirySoon
                        .map((d) => {
                          const ec = getExpiryClass(d.validade);
                          const borderCol =
                            ec === "expired"
                              ? "rgba(245,92,66,.5)"
                              : ec === "critical"
                                ? "rgba(245,92,66,.25)"
                                : "rgba(245,184,66,.25)";
                          return `<div class="expiry-item" onclick="onItem(${d.idx})" style="border-color:${borderCol}">
                      <div class="expiry-badge" style="background:${CC[d.classe] || "#888"}">${d.classe}</div>
                      <div class="expiry-info">
                        <div class="expiry-addr">${d.morada}</div>
                        <div class="expiry-date">${getExpiryDaysLabel(d.validade)} · ${d.validade}</div>
                      </div>
                    </div>`;
                        })
                        .join("")
                    : '<div class="expiry-empty">✓ Nenhum certificado expirado ou a expirar</div>'
                }
              </div>
            </div>

            <div class="dash-section">
              <div class="dash-section-title">Funil de prospeção</div>
              <div class="funnel">
                ${funnelRows
                  .map(
                    (r) => `
                  <div class="funnel-row" onclick="filterByStage('${r.val}')">
                    <div class="funnel-label" style="color:${r.color}">${r.label}</div>
                    <div class="funnel-bar-wrap">
                      <div class="funnel-bar" style="width:${Math.round((r.count / maxFunnel) * 100)}%;background:${r.color}"></div>
                    </div>
                    <div class="funnel-count">${r.count}</div>
                  </div>`,
                  )
                  .join("")}
              </div>
            </div>

            <div class="dash-section">
              <div class="dash-section-title">Funil por consultor</div>
              ${(() => {
                const byConsultor = {};
                all.forEach((d) => {
                  const cname =
                    getConsultorName(d.consultor) || "(sem consultor)";
                  if (!byConsultor[cname]) byConsultor[cname] = {};
                  const stage = d.pipeline || "prospecto";
                  byConsultor[cname][stage] =
                    (byConsultor[cname][stage] || 0) + 1;
                  byConsultor[cname]._total =
                    (byConsultor[cname]._total || 0) + 1;
                });
                const sorted = Object.entries(byConsultor)
                  .sort((a, b) => b[1]._total - a[1]._total)
                  .slice(0, 8);
                if (!sorted.length)
                  return '<div class="expiry-empty">Nenhum consultor atribuído.</div>';
                return sorted
                  .map(
                    ([nome, stages]) => `
                  <div class="dash-consultor">
                    <div class="dash-consultor-name">👤 ${nome} <span>${stages._total} imóveis</span></div>
                    <div class="funnel" style="gap:2px">
                      ${PIPELINE_STAGES.filter((s) => stages[s.val])
                        .map(
                          (s) => `
                        <div class="funnel-row" style="padding:2px 4px">
                          <div class="funnel-label" style="color:${s.color};font-size:9px;width:80px">${s.label}</div>
                          <div class="funnel-bar-wrap" style="height:10px">
                            <div class="funnel-bar" style="width:${Math.round(((stages[s.val] || 0) / stages._total) * 100)}%;background:${s.color}"></div>
                          </div>
                          <div class="funnel-count" style="font-size:9px">${stages[s.val] || 0}</div>
                        </div>`,
                        )
                        .join("")}
                    </div>
                  </div>`,
                  )
                  .join("");
              })()}
            </div>

            <div class="dash-section">
              <div class="dash-section-title">Distribuição por classe</div>
              <div class="class-bars">
                ${Object.entries(classCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(
                    ([cls, cnt]) => `
                  <div class="class-bar-row">
                    <div class="class-bar-label" style="color:${CC[cls] || "#888"}">${cls}</div>
                    <div class="class-bar-wrap">
                      <div class="class-bar-fill" style="width:${Math.round((cnt / maxClass) * 100)}%;background:${CC[cls] || "#888"}"></div>
                    </div>
                    <div class="class-bar-count">${cnt}</div>
                  </div>`,
                  )
                  .join("")}
              </div>
            </div>

            ${
              zones.length
                ? `
            <div class="dash-section">
              <div class="dash-section-title">🗺️ Zonas de Prospeção</div>
              <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">
                <div class="dash-kpi" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${zones.length}</div>
                  <div class="dash-kpi-label">Zonas criadas</div>
                </div>
                <div class="dash-kpi blue" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${allData.filter((d) => d.zone).length + customPins.filter((p) => p.zone).length}</div>
                  <div class="dash-kpi-label">Imóveis zonados</div>
                </div>
                <div class="dash-kpi" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${allData.filter((d) => !d.zone && d.lat).length + customPins.filter((p) => !p.zone && p.lat).length}</div>
                  <div class="dash-kpi-label">Sem zona</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px">
                ${zones
                  .map((z) => {
                    const sceInZone = allData.filter((d) => d.zone === z.id);
                    const cpinInZone = customPins.filter(
                      (p) => p.zone === z.id,
                    );
                    const totalInZone = sceInZone.length + cpinInZone.length;
                    const angInZone = [...sceInZone, ...cpinInZone].filter(
                      (d) => d.pipeline === "angariado",
                    ).length;
                    const contactInZone = [...sceInZone, ...cpinInZone].filter(
                      (d) => d.pipeline && d.pipeline !== "prospecto",
                    ).length;
                    const pctContact = totalInZone
                      ? Math.round((contactInZone / totalInZone) * 100)
                      : 0;
                    const maxBar = Math.max(
                      ...zones.map(
                        (zz) =>
                          allData.filter((d) => d.zone === zz.id).length +
                          customPins.filter((p) => p.zone === zz.id).length,
                      ),
                      1,
                    );
                    return `<div style="background:var(--s3);border-radius:var(--r1);padding:9px 11px;
                    cursor:pointer;border-left:3px solid ${z.color}"
                    onclick="switchView('map');setTimeout(()=>{zoneItemClick('${z.id}')},80)">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                      <div style="font-size:12px;font-weight:600;color:var(--t1);flex:1">${z.name}</div>
                      ${z.freg ? `<div style="font-size:9px;color:var(--t3)">${z.freg}</div>` : ""}
                      <div style="font-size:11px;font-weight:700;color:${z.color}">${totalInZone}</div>
                    </div>
                    <div style="background:var(--s4);border-radius:2px;height:5px;margin-bottom:5px;overflow:hidden">
                      <div style="height:100%;width:${Math.round((totalInZone / maxBar) * 100)}%;background:${z.color};border-radius:2px;opacity:.7"></div>
                    </div>
                    <div style="display:flex;gap:10px;font-size:9px;font-family:'JetBrains Mono',monospace;color:var(--t3)">
                      <span>📋 ${sceInZone.length} SCE</span>
                      <span>📍 ${cpinInZone.length} custom</span>
                      <span style="color:var(--green)">✔ ${angInZone} ang.</span>
                      <span>📞 ${pctContact}% contactados</span>
                      ${z.consultores && z.consultores.length ? `<span>👤 ${z.consultores.join(", ")}</span>` : ""}
                    </div>
                  </div>`;
                  })
                  .join("")}
              </div>
            </div>`
                : ""
            }

            ${
              routes.length
                ? `
            <div class="dash-section">
              <div class="dash-section-title">🗺️ Rotas de Prospeção</div>
              <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">
                <div class="dash-kpi" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${routes.length}</div>
                  <div class="dash-kpi-label">Rotas criadas</div>
                </div>
                <div class="dash-kpi blue" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${routes.reduce((n, r) => n + r.totalStops, 0)}</div>
                  <div class="dash-kpi-label">Imóveis alocados</div>
                </div>
                <div class="dash-kpi green" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${routes.reduce((n, r) => n + r.segments.reduce((m, s) => m + s.stops.filter((st) => st.status === "visited").length, 0), 0)}</div>
                  <div class="dash-kpi-label">Visitados</div>
                </div>
                <div class="dash-kpi" style="flex:1;min-width:80px">
                  <div class="dash-kpi-val">${routes.filter((r) => r.status === "completed").length}</div>
                  <div class="dash-kpi-label">Concluídas</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px">
                ${routes
                  .map((r) => {
                    const done = r.segments.reduce(
                      (n, s) =>
                        n +
                        s.stops.filter((st) => st.status !== "pending").length,
                      0,
                    );
                    const visited = r.segments.reduce(
                      (n, s) =>
                        n +
                        s.stops.filter((st) => st.status === "visited").length,
                      0,
                    );
                    const noAns = r.segments.reduce(
                      (n, s) =>
                        n +
                        s.stops.filter((st) => st.status === "no_answer")
                          .length,
                      0,
                    );
                    const notHome = r.segments.reduce(
                      (n, s) =>
                        n +
                        s.stops.filter((st) => st.status === "not_home").length,
                      0,
                    );
                    const total = r.totalStops;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    const distKm = (r.totalDistM / 1000).toFixed(1);
                    const dateStr = new Date(r.createdAt).toLocaleDateString(
                      "pt-PT",
                    );
                    const statusColor =
                      r.status === "completed"
                        ? "var(--green)"
                        : pct > 0
                          ? "var(--amber)"
                          : "var(--t3)";
                    return `<div style="background:var(--s3);border-radius:var(--r1);padding:9px 11px;
                    cursor:pointer;border-left:3px solid ${r.zoneColor || "var(--ind)"}"
                    onclick="setTab('routes');renderRoutesList()">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px">
                      <div style="font-size:12px;font-weight:600;color:var(--t1);flex:1;
                        white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.name}</div>
                      <div style="font-size:9px;font-weight:700;color:${statusColor}">
                        ${r.status === "completed" ? "✔ concluída" : pct + "%"}
                      </div>
                    </div>
                    <div style="background:var(--s4);border-radius:2px;height:5px;margin-bottom:6px;overflow:hidden">
                      <div style="height:100%;width:${pct}%;background:${r.status === "completed" ? "var(--green)" : "var(--ind)"};border-radius:2px;transition:width .3s"></div>
                    </div>
                    <div style="display:flex;gap:10px;font-size:9px;font-family:'JetBrains Mono',monospace;color:var(--t3);flex-wrap:wrap">
                      <span>🏠 ${total} imóveis</span>
                      <span>📍 ${distKm} km</span>
                      <span>👤 ${r.segments.length} consultor(es)</span>
                      <span style="color:var(--green)">✅ ${visited}</span>
                      <span style="color:var(--amber)">❓ ${noAns}</span>
                      <span style="color:var(--red)">🔒 ${notHome}</span>
                      <span>📅 ${dateStr}</span>
                    </div>
                    ${
                      r.segments.length > 1
                        ? `
                    <div style="margin-top:7px;display:flex;flex-direction:column;gap:3px">
                      ${r.segments
                        .map((seg, si) => {
                          const segDone = seg.stops.filter(
                            (s) => s.status !== "pending",
                          ).length;
                          const segTotal = seg.stops.length;
                          const segPct = segTotal
                            ? Math.round((segDone / segTotal) * 100)
                            : 0;
                          const segColors = [
                            "#6c63ff",
                            "#f59e0b",
                            "#10b981",
                            "#ef4444",
                            "#3b82f6",
                            "#ec4899",
                          ];
                          const col = segColors[si % segColors.length];
                          return `<div style="display:flex;align-items:center;gap:6px">
                          <div style="font-size:9px;color:var(--t2);width:90px;white-space:nowrap;
                            overflow:hidden;text-overflow:ellipsis">${seg.consultorName.split(" ")[0]}</div>
                          <div style="flex:1;background:var(--s4);border-radius:2px;height:4px;overflow:hidden">
                            <div style="height:100%;width:${segPct}%;background:${col};border-radius:2px"></div>
                          </div>
                          <div style="font-size:9px;color:var(--t3);font-family:'JetBrains Mono',monospace;
                            min-width:32px;text-align:right">${segDone}/${segTotal}</div>
                        </div>`;
                        })
                        .join("")}
                    </div>`
                        : ""
                    }
                  </div>`;
                  })
                  .join("")}
              </div>
            </div>`
                : ""
            }

          </div>`;
}

function filterByStage(stage) {
  setTab("list");
  // Set pipeline filter
  if (!activeSet.pipeline)
    activeSet.pipeline = new Set(
      PIPELINE_STAGES.map((s) => s.val).concat([""]),
    );
  activeSet.pipeline = new Set([stage]);
  applyFilters();
}

// ══════════════════════════════════════════════════════════════
// FEATURE 4: PERITOS AUTO-LOAD from data/peritos*.xlsx
// ══════════════════════════════════════════════════════════════
function peritosBtnClick() {
  document.getElementById("peritos-input").click();
}

// Try to auto-load peritos from data/ folder on startup
// Works when served via http:// (python -m http.server) — not file://
async function tryAutoLoadPeritos() {
  const candidates = [
    "data/peritos_20260318.xlsx",
    "data/peritos.xlsx",
    "data/peritos.csv",
  ];
  for (const path of candidates) {
    try {
      const resp = await fetch(path);
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      const isCSV = path.endsWith(".csv");
      if (isCSV) {
        const text = new TextDecoder("utf-8").decode(buf);
        const lines = text.split("\n").filter((l) => l.trim());
        const headers = lines[0]
          .split(",")
          .map((h) => h.trim().replace(/^"|"$/g, ""));
        const rows = lines.slice(1).map((line) => {
          const vals = line
            .split(",")
            .map((v) => v.trim().replace(/^"|"$/g, ""));
          const obj = {};
          headers.forEach((h, i) => (obj[h] = vals[i] || ""));
          return obj;
        });
        buildPeritosDB(rows);
      } else {
        const wb = XLSX.read(buf, { type: "array" });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
          defval: "",
        });
        buildPeritosDB(rows);
      }
      const n = Object.keys(peritosDB).length;
      document.getElementById("peritos-btn-label").textContent =
        `Peritos (${n})`;
      console.log(`Peritos auto-loaded from ${path}: ${n} peritos`);
      return; // success
    } catch (e) {
      // fetch failed (file:// origin or file not found) — silent
    }
  }
  // If auto-load failed, show hint in button tooltip
  const btn = document.querySelector('[onclick="peritosBtnClick()"]');
  if (btn)
    btn.title =
      "Coloca o ficheiro em data/peritos.xlsx para carregamento automático";
}

// ══════════════════════════════════════════════════════════════
// FEATURE 6: EXPORT FILTERED REPORT
// ══════════════════════════════════════════════════════════════
// toggleReportMenu — provided by UI shell

// closeReportMenu — provided by UI shell

// Build a normalised row from any pin (SCE or custom)
function pinToReportRow(d, isCustom) {
  return {
    Tipo: isCustom ? "Pin personalizado" : "SCE",
    Morada: d.morada || (isCustom ? d.morada : "") || "—",
    Localidade: d.local || "—",
    Freguesia: d.freg || "—",
    Concelho: d.conc || "—",
    Classe: d.classe || "—",
    "Estado certificado": d.estado || "—",
    "Data de Emissão": d.emissao || "—",
    "Data de Validade": d.validade || "—",
    "Alertas validade": getExpiryDaysLabel(d.validade) || "—",
    "Nº Certificado": d.cert || "—",
    "Art. Matricial": d.artM || "—",
    Fracção: d.frac || "—",
    Conservatória: d.conserv || "—",
    "Sob o Nº": d.sobN || "—",
    Perito: d.perito || "—",
    Consultor: getConsultorName(d.consultor) || "—",
    "Estado prospeção": STAGE_LABEL[d.pipeline] || "—",
    Proprietário: d.proprietario || "—",
    Contacto: d.contacto || "—",
    "Data contacto": d.dataContacto || "—",
    Interesse: d.interesse || "—",
    Notas: isCustom ? d.notas || d.comentarios || "—" : d.comentarios || "—",
    "Nº interações": (d.history || []).length,
    Lat: d.lat || "",
    Lng: d.lng || "",
  };
}

function getFilteredAll() {
  // SCE pins already filtered
  const sceRows = filtered.map((d) => pinToReportRow(d, false));
  // Custom pins — apply same pipeline filter if active
  const cpRows = customPins
    .filter(
      (p) =>
        !activeSet.pipeline ||
        activeSet.pipeline.size === 0 ||
        activeSet.pipeline.has(p.pipeline || "prospecto"),
    )
    .filter(
      (p) =>
        !activeSet.consultor ||
        activeSet.consultor.size === 0 ||
        activeSet.consultor.has(p.consultor || ""),
    )
    .map((p) => pinToReportRow(p, true));
  return [...sceRows, ...cpRows];
}

function exportReport() {
  const rows = getFilteredAll();
  if (!rows.length) {
    toast("Sem dados para exportar.", "err");
    return;
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 10 },
    { wch: 35 },
    { wch: 14 },
    { wch: 22 },
    { wch: 12 },
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 20 },
    { wch: 14 },
    { wch: 12 },
    { wch: 30 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Relatório");
  const ts = getReportTimestamp();
  XLSX.writeFile(wb, `APJ_MIPA_${ts}.xlsx`);
  toast(`Relatório Excel exportado: ${rows.length} imóveis.`, "ok");
}

// Timestamp helper: APJ_MIPA_20260318-2139
function getReportTimestamp() {
  const n = new Date();
  const d =
    n.getFullYear().toString() +
    String(n.getMonth() + 1).padStart(2, "0") +
    String(n.getDate()).padStart(2, "0");
  const t =
    String(n.getHours()).padStart(2, "0") +
    String(n.getMinutes()).padStart(2, "0");
  return `${d}-${t}`;
}

function exportReportPDF() {
  const allRows = getFilteredAll();
  if (!allRows.length) {
    toast("Sem dados para exportar.", "err");
    return;
  }

  // Check jsPDF is loaded
  if (typeof window.jspdf === "undefined" && typeof jsPDF === "undefined") {
    toast("A carregar biblioteca PDF, tenta de novo...", "inf");
    return;
  }

  toast("A gerar PDF...", "inf");

  const CC_HEX = {
    "A+": "#00c96e",
    A: "#52d162",
    B: "#a3d954",
    "B-": "#c4e044",
    C: "#d4c800",
    D: "#c88000",
    E: "#c05000",
    F: "#a02000",
    G: "#800000",
    "N/D": "#666",
  };

  // Stage colours for PDF (hex, no alpha)
  const stageColPDF = {};
  PIPELINE_STAGES.forEach((s) => {
    stageColPDF[s.label] = s.color;
  });

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const ts = new Date().toLocaleDateString("pt-PT");
  const tsFile = getReportTimestamp();
  const title = "APJ Solutions · Mapa Interactivo de Prospeção e Angariações";

  // ── Header ──────────────────────────────────────────────────
  doc.setFillColor(13, 15, 20);
  doc.rect(0, 0, 297, 20, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(74, 240, 160);
  doc.text("APJ", 10, 13);
  doc.setTextColor(200, 200, 200);
  doc.text("solutions", 20, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(180, 180, 180);
  doc.text("Mapa Interactivo de Prospeção e Angariações", 55, 13);
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 148);
  doc.text(`Gerado em ${ts}  ·  ${allRows.length} imóveis`, 220, 13);

  // ── Table ───────────────────────────────────────────────────
  const colDefs = [
    { header: "Morada", dataKey: "Morada" },
    { header: "Localidade", dataKey: "Localidade" },
    { header: "Classe", dataKey: "Classe" },
    { header: "Validade", dataKey: "Data de Validade" },
    { header: "Estado", dataKey: "Estado certificado" },
    { header: "Perito", dataKey: "Perito" },
    { header: "Art. Matricial", dataKey: "Art. Matricial" },
    { header: "Consultor", dataKey: "Consultor" },
    { header: "Proprietário", dataKey: "Proprietário" },
    { header: "Contacto", dataKey: "Contacto" },
    { header: "Pipeline", dataKey: "Estado prospeção" },
  ];

  doc.autoTable({
    columns: colDefs,
    body: allRows,
    startY: 22,
    margin: { left: 8, right: 8 },
    tableWidth: "auto",
    styles: {
      fontSize: 7,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "top",
      textColor: [40, 40, 40],
    },
    headStyles: {
      fillColor: [26, 26, 46],
      textColor: [200, 200, 200],
      fontSize: 7,
      fontStyle: "bold",
      halign: "left",
    },
    alternateRowStyles: { fillColor: [245, 245, 248] },
    columnStyles: {
      0: { cellWidth: 50 }, // Morada
      1: { cellWidth: 20 }, // Localidade
      2: { cellWidth: 12 }, // Classe
      3: { cellWidth: 22 }, // Validade
      4: { cellWidth: 16 }, // Estado
      5: { cellWidth: 16 }, // Perito
      6: { cellWidth: 18 }, // Art. Matricial
      7: { cellWidth: 24 }, // Consultor
      8: { cellWidth: 26 }, // Proprietário
      9: { cellWidth: 26 }, // Contacto
      10: { cellWidth: 22 }, // Pipeline
    },
    didParseCell(data) {
      if (data.section !== "body") return;
      const row = data.row.raw;

      // Helper: expand #abc → #aabbcc, parse to [r,g,b]
      function hexRgb(hex) {
        if (!hex || hex[0] !== "#") return null;
        let h = hex.slice(1);
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        if (h.length !== 6) return null;
        return [
          parseInt(h.slice(0, 2), 16),
          parseInt(h.slice(2, 4), 16),
          parseInt(h.slice(4, 6), 16),
        ];
      }

      // Classe cell — coloured background
      if (data.column.dataKey === "Classe") {
        const rgb = hexRgb(CC_HEX[data.cell.raw]);
        if (rgb) {
          data.cell.styles.fillColor = rgb;
          data.cell.styles.textColor = [15, 15, 15];
          data.cell.styles.fontStyle = "bold";
        }
        return; // skip row tint for this cell
      }

      // Pipeline cell — coloured text only (no fill)
      if (data.column.dataKey === "Estado prospeção") {
        const rgb = hexRgb(stageColPDF[data.cell.raw]);
        if (rgb) {
          data.cell.styles.textColor = rgb;
          data.cell.styles.fontStyle = "bold";
        }
      }

      // Custom pin rows — subtle blue tint (only on non-classe cells)
      if (row && row["Tipo"] === "Pin personalizado") {
        data.cell.styles.fillColor = [236, 246, 255];
      }
    },
    didDrawPage(data) {
      // Footer on each page
      const pageCount = doc.internal.getNumberOfPages();
      const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `APJ_MIPA_${tsFile}  ·  Página ${pageNum} de ${pageCount}`,
        data.settings.margin.left,
        doc.internal.pageSize.height - 5,
      );
    },
  });

  // ── Open in new tab ──────────────────────────────────────────
  const pdfBlob = doc.output("blob");
  const blobUrl = URL.createObjectURL(pdfBlob);
  const tab = window.open(blobUrl, "_blank");
  if (!tab) {
    // Fallback: direct download if popup blocked
    doc.save(`APJ_MIPA_${tsFile}.pdf`);
    toast("Popup bloqueado — PDF descarregado directamente.", "inf");
  } else {
    toast(`PDF gerado: ${allRows.length} imóveis.`, "ok");
    // Clean up blob URL after tab opens
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  }
}

// ══════════════════════════════════════════════════════════════
// FEATURE 3: AUTO-RESTORE SESSION on startup
// ══════════════════════════════════════════════════════════════
function tryRestoreAutoFull() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY + "_full");
    if (!saved) return;
    const session = JSON.parse(saved);
    if (!session.allData || !session.allData.length) return;

    // Clear existing markers before restore
    if (window.markerCluster) window.markerCluster.clearLayers();

    allData = session.allData;
    customPins = session.customPins || [];

    // Restore peritos
    if (session.peritosDB && Object.keys(session.peritosDB).length) {
      peritosDB = session.peritosDB;
      peritosColumns = session.peritosColumns || [];
      const np = Object.keys(peritosDB).length;
      document.getElementById("peritos-btn-label").textContent =
        `Peritos (${np})`;
    }

    // Restore consultores
    if (session.consultoresDB && Object.keys(session.consultoresDB).length) {
      consultoresDB = session.consultoresDB;
      consultoresArr = session.consultoresArr || [];
      const nc = consultoresArr.length;
      const btnLbl = document.getElementById("consultores-btn-label");
      if (btnLbl) btnLbl.textContent = `Consultores (${nc})`;
    }

    // Restore zones
    if (session.zones && Array.isArray(session.zones) && session.zones.length) {
      zones = session.zones;
    }

    // Restore routes
    if (session.routes && Array.isArray(session.routes)) {
      routes = session.routes;
    }

    // Restore SCE import log
    if (session.sceImportLog && Array.isArray(session.sceImportLog)) {
      sceImportLog = session.sceImportLog;
    }

    onDataLoaded();
    // Assign zones BEFORE placing pins so placeCPin zone-check works
    if (zones.length) assignZonesToData();
    allData.forEach((d) => {
      if (d.ok || d.manual) placeMarker(d);
    });
    customPins.forEach((p) => placeCPin(p));
    fitBounds();

    // Render zone layers and list
    if (zones.length) {
      renderZoneLayers();
      renderZonesList();
    }

    // Render routes badge
    if (routes.length) renderRoutesList();

    toast("Sessão restaurada automaticamente.", "inf");
  } catch (e) {
    console.warn("Restore failed:", e);
  }
}

// ══════════════════════════════════════════════════════════════
// CONSULTORES — same pattern as peritos, loaded from Excel/CSV
// ══════════════════════════════════════════════════════════════
let consultoresDB = {}; // { 'C01': { Nome:'...', Tel:'...', ... } }
let consultoresArr = []; // [{id, nome, ...}] ordered list for selects

// Button click
function consultoresBtnClick() {
  document.getElementById("consultores-input").click();
}

// Load file
document
  .getElementById("consultores-input")
  .addEventListener("change", function (e) {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        let rows;
        if (f.name.endsWith(".csv")) {
          const lines = ev.target.result.split("\n").filter((l) => l.trim());
          const headers = lines[0]
            .split(",")
            .map((h) => h.trim().replace(/^"|"$/g, ""));
          rows = lines.slice(1).map((line) => {
            const vals = line
              .split(",")
              .map((v) => v.trim().replace(/^"|"$/g, ""));
            const obj = {};
            headers.forEach((h, i) => (obj[h] = vals[i] || ""));
            return obj;
          });
        } else {
          const wb = XLSX.read(ev.target.result, { type: "array" });
          rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
            defval: "",
          });
        }
        buildConsultoresDB(rows);
        const n = consultoresArr.length;
        document.getElementById("consultores-btn-label").textContent =
          `Consultores (${n})`;
        refreshAllConsultorSelects();
        buildConsultorChips();
        buildDashboard(); // refresh dashboard with new consultor names
        toast(`${n} consultores carregados.`, "ok");
      } catch (err) {
        toast("Erro ao ler ficheiro de consultores.", "err");
      }
    };
    if (f.name.endsWith(".csv")) reader.readAsText(f, "UTF-8");
    else reader.readAsArrayBuffer(f);
    e.target.value = "";
  });

function buildConsultoresDB(rows) {
  consultoresDB = {};
  consultoresArr = [];
  if (!rows.length) return;
  const allCols = Object.keys(rows[0]);
  // Key column: first col, or one named ID/Código/Nome
  const keyCol =
    allCols.find((c) => /^(id|código|codigo|nº|numero)$/i.test(c.trim())) ||
    allCols[0];
  const nameCol =
    allCols.find((c) => /^nome$/i.test(c.trim())) || allCols[1] || allCols[0];
  rows.forEach((r) => {
    const id = (r[keyCol] || "").toString().trim();
    const nome = (r[nameCol] || "").toString().trim();
    if (!id) return;
    consultoresDB[id] = r;
    consultoresArr.push({ id, nome, ...r });
  });
}

function getConsultorName(id) {
  if (!id) return "";
  const c = consultoresDB[id];
  if (!c) return id; // fallback to id if not found
  const cols = Object.keys(c);
  const nameCol =
    cols.find((k) => /^nome$/i.test(k.trim())) || cols[1] || cols[0];
  return (c[nameCol] || "").toString().trim() || id;
}

// Build consultor filter chips dynamically
function buildConsultorChips() {
  const box = document.getElementById("chips-consultor");
  if (!box) return;
  if (!consultoresArr.length) {
    box.innerHTML =
      '<span style="font-size:10px;color:var(--dim)">Carrega consultores.xlsx para filtrar</span>';
    return;
  }
  activeSet.consultor = new Set();
  box.innerHTML = "";
  const allConsultors = [
    ...new Set(allData.map((d) => d.consultor || "").filter(Boolean)),
  ];
  if (!allConsultors.length) {
    box.innerHTML =
      '<span style="font-size:10px;color:var(--dim)">Nenhum imóvel com consultor atribuído</span>';
    return;
  }
  allConsultors.forEach((id) => {
    const nome = getConsultorName(id);
    const ch = document.createElement("div");
    ch.className = "chip";
    ch.textContent = nome;
    ch.style.cssText =
      "background:rgba(74,200,240,.1);border-color:var(--blue);color:var(--blue)";
    ch.onclick = () => {
      if (activeSet.consultor.has(id)) {
        activeSet.consultor.delete(id);
        ch.classList.add("off");
      } else {
        activeSet.consultor.add(id);
        ch.classList.remove("off");
      }
      applyFilters();
    };
    box.appendChild(ch);
  });
}

// Populate all consultor <select> elements with current list
function refreshAllConsultorSelects() {
  const opts =
    '<option value="">— Sem consultor atribuído —</option>' +
    consultoresArr
      .map((c) => `<option value="${c.id}">${c.nome || c.id}</option>`)
      .join("");
  ["ex-consultor", "cp-consultor"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      const cur = el.value;
      el.innerHTML = opts;
      el.value = cur;
    }
  });
}

// Auto-load from data/ folder
async function tryAutoLoadConsultores() {
  const candidates = ["data/consultores.xlsx", "data/consultores.csv"];
  for (const path of candidates) {
    try {
      const resp = await fetch(path);
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      if (path.endsWith(".csv")) {
        const text = new TextDecoder("utf-8").decode(buf);
        const lines = text.split("\n").filter((l) => l.trim());
        const headers = lines[0]
          .split(",")
          .map((h) => h.trim().replace(/^"|"$/g, ""));
        const rows = lines.slice(1).map((line) => {
          const vals = line
            .split(",")
            .map((v) => v.trim().replace(/^"|"$/g, ""));
          const obj = {};
          headers.forEach((h, i) => (obj[h] = vals[i] || ""));
          return obj;
        });
        buildConsultoresDB(rows);
      } else {
        const wb = XLSX.read(buf, { type: "array" });
        buildConsultoresDB(
          XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
            defval: "",
          }),
        );
      }
      const n = consultoresArr.length;
      if (n) {
        document.getElementById("consultores-btn-label").textContent =
          `Consultores (${n})`;
        refreshAllConsultorSelects();
      }
      return;
    } catch (e) {}
  }
}

// ══════════════════════════════════════════════════════════════
// SESSION ENGINE v2 — JSON-first, Excel for interop
// ══════════════════════════════════════════════════════════════

// Build the full session object (JSON-serialisable)
function buildSessionObject() {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    appVersion: document.querySelector(".logo-version")?.textContent,
    allData,
    customPins,
    peritosDB,
    peritosColumns,
    consultoresDB,
    consultoresArr,
    zones,
    routes,
    sceImportLog,
  };
}

// Serialise — strip large file attachments for leaner JSON
function sessionToJSON(includeFiles = false) {
  const s = buildSessionObject();
  if (!includeFiles) {
    s.allData = s.allData.map((d) => ({ ...d, ficheiros: [] }));
    s.customPins = s.customPins.map((p) => ({ ...p, ficheiros: [] }));
  }
  return JSON.stringify(s);
}

// ── Save indicator ─────────────────────────────────────────────
let _saveIndTimer;
function showSaveIndicator(state, text) {
  const el = document.getElementById("save-indicator");
  const ico = document.getElementById("save-indicator-icon");
  const txt = document.getElementById("save-indicator-text");
  if (!el) return;
  el.className = `show ${state}`;
  txt.textContent = text;
  clearTimeout(_saveIndTimer);
  if (state === "saved") {
    _saveIndTimer = setTimeout(() => el.classList.remove("show"), 2500);
  }
}

// ── Auto-save to localStorage (silent, every change) ──────────
function autoSaveLocal() {
  showSaveIndicator("saving", "A guardar…");
  try {
    const s = buildSessionObject();
    s.allData = s.allData.map((d) => ({ ...d, ficheiros: [] }));
    s.customPins = s.customPins.map((p) => ({ ...p, ficheiros: [] }));
    localStorage.setItem(STORAGE_KEY + "_full", JSON.stringify(s));
    showSaveIndicator("saved", "Guardado");
  } catch (e) {
    showSaveIndicator("saving", "Demasiado grande para auto-save");
    setTimeout(
      () => document.getElementById("save-indicator")?.classList.remove("show"),
      3000,
    );
  }
}

// ── Save session as JSON file (main save button) ───────────────
let _currentSessionName = null; // tracks last-used filename

function saveSessionJSON(customName) {
  const json = sessionToJSON(false);
  const ts = getReportTimestamp();
  const name = customName || _currentSessionName || `APJ_MIPA_${ts}.apjsession`;
  _currentSessionName = name;
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
  // Update btn-save title to show last save time
  const btn = document.getElementById("btn-save");
  if (btn)
    btn.title = `Guardado: ${new Date().toLocaleTimeString("pt-PT")} — ${name}`;
  toast(`Sessão guardada: ${name}`, "ok");
  autoSaveLocal();
}

// ── Save as… (prompt for name) ─────────────────────────────────
function saveSessionAs() {
  const ts = getReportTimestamp();
  const def = _currentSessionName || `APJ_MIPA_${ts}.apjsession`;
  const name = prompt("Nome do ficheiro de sessão:", def);
  if (!name) return;
  const finalName = name.endsWith(".apjsession") ? name : name + ".apjsession";
  saveSessionJSON(finalName);
}

// ── Save menu toggle ───────────────────────────────────────────
// toggleSaveMenu — provided by UI shell

// closeSaveMenu — provided by UI shell

// ── Export as Excel (legacy/interop) ──────────────────────────
function saveSessionXLSX() {
  const rows = allData.map((d) => ({
    "Nº Certificado": d.cert,
    "Classe Energética": d.classe,
    "Tipo de Documento": d.tipo,
    "Morada / Localização": d.morada,
    Localidade: d.local,
    Freguesia: d.freg,
    Concelho: d.conc,
    "Data de Emissão": d.emissao,
    "Data de Validade": d.validade,
    "Nº Perito Qualificado": d.perito,
    Conservatória: d.conserv,
    "Sob o Nº": d.sobN,
    "Art. Matricial": d.artM,
    "Fracção Autónoma": d.frac,
    Estado: d.estado,
    _proprietario: d.proprietario,
    _contacto: d.contacto,
    _consultor: d.consultor || "",
    _pipeline: d.pipeline || "prospecto",
    _dataContacto: d.dataContacto,
    _interesse: d.interesse,
    _comentarios: d.comentarios,
    _lat: d.lat || "",
    _lng: d.lng || "",
    _manual: d.manual ? "true" : "false",
    _history: JSON.stringify(d.history || []),
    _ficheiros: JSON.stringify(d.ficheiros || []),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(rows),
    "SCE_Sessao",
  );
  if (Object.keys(peritosDB).length)
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(Object.values(peritosDB)),
      "Peritos_DB",
    );
  if (Object.keys(consultoresDB).length)
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(Object.values(consultoresDB)),
      "Consultores_DB",
    );
  // Save Zones_DB sheet
  if (zones && zones.length) {
    const zRows = zones.map((z) => ({
      id: z.id,
      name: z.name,
      color: z.color,
      freg: z.freg || "",
      polygon: JSON.stringify(z.polygon),
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(zRows),
      "Zones_DB",
    );
  }

  if (customPins.length) {
    const cpRows = customPins.map((p) => ({
      _tipo: "PIN_CUSTOM",
      _id: p.id,
      _lat: p.lat,
      _lng: p.lng,
      "Morada / Localização": p.morada || "",
      Localidade: p.local || "",
      Freguesia: p.freg || "",
      Concelho: p.conc || "",
      "Art. Matricial": p.artM || "",
      "Fracção Autónoma": p.frac || "",
      Conservatória: p.conserv || "",
      "Sob o Nº": p.sobN || "",
      "Nº Certificado": p.cert || "",
      "Classe Energética": p.classe || "",
      _proprietario: p.proprietario || "",
      _contacto: p.contacto || "",
      _consultor: p.consultor || "",
      _contactado: p.contactado || "",
      _dataContacto: p.dataContacto || "",
      _interesse: p.interesse || "",
      _comentarios: p.notas || "",
      _pipeline: p.pipeline || "prospecto",
      _pinColor: p.pinColor || "",
      _pinEmoji: p.pinEmoji || "",
      _history: JSON.stringify(p.history || []),
      _ficheiros: JSON.stringify(p.ficheiros || []),
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(cpRows),
      "Pins_Personalizados",
    );
  }
  const ts = getReportTimestamp();
  XLSX.writeFile(wb, `APJ_MIPA_${ts}.xlsx`);
  toast("Sessão exportada em Excel.", "ok");
}

// ── Load session — handles .apjsession (JSON) and .xlsx ───────
function loadSessionFromJSON(json, filename) {
  try {
    const s = JSON.parse(json);
    if (!s.allData || !s.allData.length) {
      toast("Ficheiro de sessão vazio ou inválido.", "err");
      return;
    }

    // Clear map
    if (window.markerCluster) window.markerCluster.clearLayers();
    Object.values(cpinMarkers).forEach((m) =>
      (window.markerCluster || map).removeLayer(m),
    );
    cpinMarkers = {};

    allData = s.allData;
    customPins = s.customPins || [];

    // Restore peritos
    if (s.peritosDB && Object.keys(s.peritosDB).length) {
      peritosDB = s.peritosDB;
      peritosColumns = s.peritosColumns || [];
      document.getElementById("peritos-btn-label").textContent =
        `Peritos (${Object.keys(peritosDB).length})`;
    }

    // Restore consultores
    if (s.consultoresDB && Object.keys(s.consultoresDB).length) {
      consultoresDB = s.consultoresDB;
      consultoresArr = s.consultoresArr || [];
      const lblC = document.getElementById("consultores-btn-label");
      if (lblC) lblC.textContent = `Consultores (${consultoresArr.length})`;
      refreshAllConsultorSelects();
    }

    // Restaurar zonas
    if (s.zones && Array.isArray(s.zones)) {
      zones = s.zones;
    }

    // Restaurar rotas
    if (s.routes && Array.isArray(s.routes)) {
      routes = s.routes;
    }

    // Restaurar log de importações SCE
    if (s.sceImportLog && Array.isArray(s.sceImportLog)) {
      sceImportLog = s.sceImportLog;
    }

    onDataLoaded();
    // Assign zones BEFORE placing pins so placeCPin zone-check works
    if (zones.length) assignZonesToData();
    allData.forEach((d) => {
      if (d.ok || d.manual) placeMarker(d);
    });
    customPins.forEach((p) => placeCPin(p));
    fitBounds();

    // Render zone layers and list
    if (zones.length) {
      renderZoneLayers();
      renderZonesList();
    }

    // Render routes badge
    if (routes.length) renderRoutesList();
    const btn = document.getElementById("btn-save");
    if (btn) btn.title = `Sessão: ${filename || "sem nome"}`;
    autoSaveLocal();
    toast(
      `Sessão carregada: ${allData.length} imóveis, ${customPins.length} pins personalizados.`,
      "ok",
    );
  } catch (e) {
    console.error("loadSessionFromJSON error:", e);
    toast("Erro ao carregar sessão JSON: " + e.message, "err");
  }
}

// ── Ctrl+S shortcut ────────────────────────────────────────────
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    if (!document.getElementById("btn-save").disabled) saveSessionJSON();
  }
});

// ══════════════════════════════════════════════════════════════
// VIEW SWITCHER — Map vs Dashboard
// ══════════════════════════════════════════════════════════════
function switchView(view) {
  document
    .querySelectorAll(".app-view")
    .forEach((v) => v.classList.remove("active"));
  document
    .querySelectorAll('.nav-item[id^="nav-"]')
    .forEach((n) => n.classList.remove("active"));
  document.getElementById("view-" + view)?.classList.add("active");
  document.getElementById("nav-" + view)?.classList.add("active");

  const titles = { map: "Mapa", dash: "Dashboard" };
  document.getElementById("tb-breadcrumb").innerHTML =
    `<span>${titles[view] || view}</span>`;

  if (view === "dash") renderFullDashboard();
  if (view === "map" && window.map)
    setTimeout(() => window.map.invalidateSize(), 50);
}

// Full-page dashboard render (in view-dash)
function renderFullDashboard() {
  const all = [
    ...allData,
    ...customPins.map((p) => ({
      pipeline: p.pipeline || "prospecto",
      validade: "",
      classe: p.classe || "N/D",
      consultor: p.consultor || "",
      morada: p.morada || "",
      comentarios: p.notas || "",
      history: p.history || [],
      idx: "cp_" + p.id,
    })),
  ];
  const total = all.length;
  if (!total) return;

  const CC = {
    "A+": "#00c96e",
    A: "#52d162",
    B: "#a3d954",
    "B-": "#c4e044",
    C: "#f5e642",
    D: "#f5b942",
    E: "#f58c42",
    F: "#f55c42",
    G: "#d62b2b",
    "N/D": "#888",
  };

  // KPIs
  const angariados = all.filter((d) => d.pipeline === "angariado").length;
  const emNeg = all.filter((d) => d.pipeline === "negociacao").length;
  const prospecto = all.filter(
    (d) => !d.pipeline || d.pipeline === "prospecto",
  ).length;
  const comHistorico = all.filter((d) => d.history && d.history.length).length;
  const expExpired = allData.filter(
    (d) => getExpiryClass(d.validade) === "expired",
  ).length;
  const expCritical = allData.filter(
    (d) => getExpiryClass(d.validade) === "critical",
  ).length;
  // ── Zonas ──
  const totalZoned =
    allData.filter((d) => d.zone).length +
    customPins.filter((p) => p.zone).length;
  const totalUnzoned =
    allData.filter((d) => !d.zone && d.lat).length +
    customPins.filter((p) => !p.zone && p.lat).length;
  const pctZoned =
    totalZoned + totalUnzoned
      ? Math.round((totalZoned / (totalZoned + totalUnzoned)) * 100)
      : 0;
  const maxZoneBar = Math.max(
    ...zones.map(
      (z) =>
        allData.filter((d) => d.zone === z.id).length +
        customPins.filter((p) => p.zone === z.id).length,
    ),
    1,
  );

  // ── Rotas ──
  const rTotalAllocated = routes.reduce((n, r) => n + r.totalStops, 0);
  const rTotalVisited = routes.reduce(
    (n, r) =>
      n +
      r.segments.reduce(
        (m, s) => m + s.stops.filter((st) => st.status !== "pending").length,
        0,
      ),
    0,
  );
  const rTotalCompleted = routes.filter((r) => r.status === "completed").length;
  const rPctGlobal = rTotalAllocated
    ? Math.round((rTotalVisited / rTotalAllocated) * 100)
    : 0;

  // Progresso agregado por consultor (todas as rotas)
  const rByConsultor = {};
  routes.forEach((r) => {
    r.segments.forEach((seg) => {
      const cn = seg.consultorName || seg.consultorId || "Sem consultor";
      if (!rByConsultor[cn]) rByConsultor[cn] = { total: 0, done: 0 };
      rByConsultor[cn].total += seg.stops.length;
      rByConsultor[cn].done += seg.stops.filter(
        (s) => s.status !== "pending",
      ).length;
    });
  });

  document.getElementById("dash-kpi-row").innerHTML = `
          <div class="kpi-card" style="--kpi-color:#4ade80;--kpi-bg:rgba(74,222,128,.1)">
            <div class="kpi-top"><div class="kpi-icon">🏠</div></div>
            <div class="kpi-val">${total}</div>
            <div class="kpi-label">Total imóveis</div>
          </div>
          <div class="kpi-card" style="--kpi-color:#6c63ff;--kpi-bg:rgba(108,99,255,.1)">
            <div class="kpi-top"><div class="kpi-icon">🤝</div></div>
            <div class="kpi-val">${emNeg}</div>
            <div class="kpi-label">Em negociação</div>
          </div>
          <div class="kpi-card" style="--kpi-color:#4ade80;--kpi-bg:rgba(74,222,128,.08)">
            <div class="kpi-top"><div class="kpi-icon">✅</div></div>
            <div class="kpi-val">${angariados}</div>
            <div class="kpi-label">Angariados</div>
          </div>
          <div class="kpi-card" style="--kpi-color:#fbbf24;--kpi-bg:rgba(251,191,36,.08)">
            <div class="kpi-top"><div class="kpi-icon">📋</div></div>
            <div class="kpi-val">${prospecto}</div>
            <div class="kpi-label">Por prospectar</div>
          </div>
        `;

  // Pipeline funnel
  const STAGES = PIPELINE_STAGES || [];
  const maxF = Math.max(
    ...STAGES.map((s) => all.filter((d) => d.pipeline === s.val).length),
    1,
  );
  const funnelHTML = STAGES.map((s) => {
    const cnt = all.filter((d) => d.pipeline === s.val).length;
    return `<div class="funnel-row" onclick="switchView('map');setTab('list')">
            <div class="funnel-label" style="color:${s.color}">${s.label}</div>
            <div class="funnel-bar-wrap"><div class="funnel-bar" style="width:${Math.round((cnt / maxF) * 100)}%;background:${s.color}"></div></div>
            <div class="funnel-count">${cnt}</div>
          </div>`;
  }).join("");

  // Class distribution
  const classCounts = {};
  all.forEach((d) => {
    classCounts[d.classe] = (classCounts[d.classe] || 0) + 1;
  });
  const maxC = Math.max(...Object.values(classCounts), 1);
  const classHTML = Object.entries(classCounts)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([cls, cnt]) =>
        `<div class="class-bar-row">
            <div class="class-bar-label" style="color:${CC[cls] || "#888"}">${cls}</div>
            <div class="class-bar-wrap"><div class="class-bar-fill" style="width:${Math.round((cnt / maxC) * 100)}%;background:${CC[cls] || "#888"}"></div></div>
            <div class="class-bar-count">${cnt}</div>
          </div>`,
    )
    .join("");

  // Expiry alerts
  /*const expiryItems = allData
    .filter((d) =>
      ["expired", "critical", "warning"].includes(getExpiryClass(d.validade)),
    )
    .sort((a, b) => {
      const da = parseValidade(a.validade),
        db = parseValidade(b.validade);
      return (db || new Date(0)) - (da || new Date(0));
    });
  const expiryHTML = expiryItems.length
    ? expiryItems
        .map(
          (d) => `
              <div class="expiry-item" onclick="switchView('map');onItem(${d.idx})">
                <div class="expiry-badge" style="background:${CC[d.classe] || "#888"}">${d.classe}</div>
                <div class="expiry-info">
                  <div class="expiry-addr">${d.morada}</div>
                  <div class="expiry-date">${getExpiryDaysLabel(d.validade)} · ${d.validade}</div>
                </div>
              </div>`,
        )
        .join("")
    : '<div class="expiry-empty">✓ Sem certificados a expirar</div>'; */
  const sortByDate = (a, b) => {
    const da = parseValidade(a.validade),
      db = parseValidade(b.validade);
    return (da || new Date(0)) - (db || new Date(0));
  };

  const expiredItems = allData
    .filter((d) => getExpiryClass(d.validade) === "expired")
    .sort(sortByDate);
  const expiringItems = allData
    .filter((d) => ["critical", "warning"].includes(getExpiryClass(d.validade)))
    .sort(sortByDate);

  const mkExpiryRow = (d) => `
  <div class="expiry-item" onclick="switchView('map');onItem(${d.idx})">
    <div class="expiry-badge" style="background:${CC[d.classe] || "#888"}">${d.classe}</div>
    <div class="expiry-info">
      <div class="expiry-addr">${d.morada}</div>
      <div class="expiry-date">${getExpiryDaysLabel(d.validade)} · ${d.validade}</div>
    </div>
  </div>`;

  const expiredHTML = expiredItems.length
    ? expiredItems.map(mkExpiryRow).join("")
    : '<div class="expiry-empty">Nenhum expirado</div>';
  const expiringHTML = expiringItems.length
    ? expiringItems.map(mkExpiryRow).join("")
    : '<div class="expiry-empty">Nenhum a expirar</div>';

  // Consultor breakdown
  const byC = {};
  all.forEach((d) => {
    const cn = getConsultorName(d.consultor) || "(sem consultor)";
    if (!byC[cn]) byC[cn] = { total: 0 };
    byC[cn].total++;
    byC[cn][d.pipeline || "prospecto"] =
      (byC[cn][d.pipeline || "prospecto"] || 0) + 1;
  });
  const topConsultores = Object.entries(byC)
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5);
  const consultorHTML = topConsultores
    .map(([nome, data]) => {
      const pct = data.total > 0;
      return `<div class="dash-consultor">
            <div class="dash-consultor-name">👤 ${nome} <span>${data.total} imóveis</span></div>
            <div class="funnel-h">
              ${(STAGES || [])
                .filter((s) => data[s.val])
                .map(
                  (s) => `
                <div class="funnel-row">
                  <div class="funnel-label" style="color:${s.color};font-size:10px;width:90px">${s.label}</div>
                  <div class="funnel-bar-wrap" style="height:4px"><div class="funnel-bar" style="width:${Math.round(((data[s.val] || 0) / data.total) * 100)}%;background:${s.color}"></div></div>
                  <div class="funnel-count" style="font-size:10px">${data[s.val]}</div>
                </div>`,
                )
                .join("")}
            </div>
          </div>`;
    })
    .join("");

  // ── Card Zonas ──
  const zoneCardHTML = zones.length
    ? `
  <div class="dash-card">
    <div class="dash-card-title">Zonas de Prospeção <span>${zones.length}</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:12px">
      <div class="dash-kpi"><div class="dash-kpi-val">${zones.length}</div><div class="dash-kpi-label">Zonas</div></div>
      <div class="dash-kpi blue"><div class="dash-kpi-val">${totalZoned}</div><div class="dash-kpi-label">Zonados</div></div>
      <div class="dash-kpi"><div class="dash-kpi-val">${totalUnzoned}</div><div class="dash-kpi-label">Sem zona</div></div>
    </div>
    <div style="background:var(--s4);border-radius:4px;height:6px;overflow:hidden;margin-bottom:12px">
      <div style="height:100%;width:${pctZoned}%;background:var(--ind);border-radius:4px;transition:width .3s"></div>
    </div>
    <div style="font-size:9px;color:var(--t3);text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px;display:flex;justify-content:space-between">
      <span>Zona</span><span>Imóveis · Ang · Contactados%</span>
    </div>
    ${zones
      .map((z) => {
        const sceZ = allData.filter((d) => d.zone === z.id);
        const cpZ = customPins.filter((p) => p.zone === z.id);
        const tot = sceZ.length + cpZ.length;
        const ang = [...sceZ, ...cpZ].filter(
          (d) => d.pipeline === "angariado",
        ).length;
        const cont = [...sceZ, ...cpZ].filter(
          (d) => d.pipeline && d.pipeline !== "prospecto",
        ).length;
        const pctC = tot ? Math.round((cont / tot) * 100) : 0;
        return `
        <div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--b1);cursor:pointer"
             onclick="switchView('map');setTimeout(()=>zoneItemClick('${z.id}'),80)">
          <div style="width:9px;height:9px;border-radius:50%;background:${z.color};flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div style="font-size:11px;font-weight:600;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${z.name}</div>
            <div style="background:var(--s4);border-radius:2px;height:3px;margin-top:3px;overflow:hidden">
              <div style="height:100%;width:${Math.round((tot / maxZoneBar) * 100)}%;background:${z.color};border-radius:2px"></div>
            </div>
          </div>
          <div style="font-size:10px;font-family:JetBrains Mono,monospace;color:var(--t3);text-align:right;flex-shrink:0">
            <span style="color:var(--t1);font-weight:700">${tot}</span>
            · <span style="color:var(--green)">${ang}</span>
            · <span style="color:var(--ind)">${pctC}%</span>
          </div>
        </div>`;
      })
      .join("")}
  </div>`
    : "";

  // ── Card Rotas ──
  const routeCardHTML = routes.length
    ? `
  <div class="dash-card">
    <div class="dash-card-title">Rotas de Prospeção <span>${routes.length}</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;margin-bottom:10px">
      <div class="dash-kpi"><div class="dash-kpi-val">${routes.length}</div><div class="dash-kpi-label">Rotas</div></div>
      <div class="dash-kpi blue"><div class="dash-kpi-val">${rTotalAllocated}</div><div class="dash-kpi-label">Alocados</div></div>
      <div class="dash-kpi green"><div class="dash-kpi-val">${rTotalVisited}</div><div class="dash-kpi-label">Visitados</div></div>
      <div class="dash-kpi"><div class="dash-kpi-val">${rTotalCompleted}</div><div class="dash-kpi-label">Concluídas</div></div>
    </div>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
      <div style="flex:1;background:var(--s4);border-radius:4px;height:8px;overflow:hidden">
        <div style="height:100%;width:${rPctGlobal}%;background:${rPctGlobal === 100 ? "var(--green)" : "var(--ind)"};border-radius:4px;transition:width .3s"></div>
      </div>
      <div style="font-size:13px;font-weight:700;color:${rPctGlobal === 100 ? "var(--green)" : "var(--t1)"};min-width:38px;text-align:right">${rPctGlobal}%</div>
    </div>
    <div style="font-size:10px;font-weight:600;color:var(--t2);text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">Por Consultor</div>
    ${Object.entries(rByConsultor)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([nome, d]) => {
        const pct = d.total ? Math.round((d.done / d.total) * 100) : 0;
        const col =
          pct === 100 ? "var(--green)" : pct > 0 ? "var(--amber)" : "var(--t4)";
        return `
        <div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--b1)">
          <div style="flex:1;min-width:0">
            <div style="font-size:11px;color:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nome}</div>
            <div style="background:var(--s4);border-radius:2px;height:4px;margin-top:3px;overflow:hidden">
              <div style="height:100%;width:${pct}%;background:${col};border-radius:2px;transition:width .3s"></div>
            </div>
          </div>
          <div style="font-size:10px;font-family:JetBrains Mono,monospace;color:var(--t3);min-width:70px;text-align:right">
            ${d.done}/${d.total} <span style="color:${col};font-weight:700">${pct}%</span>
          </div>
        </div>`;
      })
      .join("")}
    <div style="font-size:10px;font-weight:600;color:var(--t2);text-transform:uppercase;letter-spacing:.05em;margin:10px 0 6px">Por Rota</div>
    ${routes
      .map((r) => {
        const done = r.segments.reduce(
          (n, s) => n + s.stops.filter((st) => st.status !== "pending").length,
          0,
        );
        const pct = r.totalStops ? Math.round((done / r.totalStops) * 100) : 0;
        const col =
          r.status === "completed"
            ? "var(--green)"
            : pct > 0
              ? "var(--amber)"
              : "var(--t4)";
        return `
        <div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--b1);cursor:pointer"
            onclick="setTab('routes');renderRoutesList()">
          <div style="width:8px;height:8px;border-radius:50%;background:${r.zoneColor || "var(--ind)"};flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div style="font-size:11px;font-weight:600;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.name}</div>
            <div style="background:var(--s4);border-radius:2px;height:3px;margin-top:3px;overflow:hidden">
              <div style="height:100%;width:${pct}%;background:${col};border-radius:2px;transition:width .3s"></div>
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0;font-family:JetBrains Mono,monospace;font-size:10px;color:var(--t3)">
            ${done}/${r.totalStops}<br><span style="color:${col};font-weight:700">${pct}%</span>
          </div>
        </div>`;
      })
      .join("")}
  </div>`
    : "";

  document.getElementById("dash-main-grid").innerHTML = `
          <div class="dash-card">
            <div class="dash-card-title">Funil de Prospeção <span>${total} total</span></div>
            <div class="funnel-h">${funnelHTML}</div>
          </div>
          <div class="dash-card" style="display:flex;flex-direction:column;flex-shrink:0">
  <div class="dash-card-title">⚠️ Alertas de Validade
    <span>${expExpired + expCritical} alertas</span>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;flex:1;min-height:0">

    <!-- Coluna EXPIRADOS -->
    <div style="display:flex;flex-direction:column;min-height:0">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-shrink:0">
        <span style="font-size:10px;font-weight:700;text-transform:uppercase;
                    letter-spacing:.05em;color:var(--red)">Expirados</span>
        <span style="font-size:11px;font-weight:700;color:var(--red)">${expExpired}</span>
      </div>
      <div style="height:3px;border-radius:2px;background:var(--red);opacity:.4;margin-bottom:8px;flex-shrink:0"></div>
      <div class="expiry-list" style="max-height:320px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--b2) transparent">${expiredHTML}</div>
    </div>

    <!-- Coluna A EXPIRAR -->
    <div style="display:flex;flex-direction:column;min-height:0">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-shrink:0">
        <span style="font-size:10px;font-weight:700;text-transform:uppercase;
                    letter-spacing:.05em;color:var(--amber)">A expirar</span>
        <span style="font-size:11px;font-weight:700;color:var(--amber)">${expCritical}</span>
      </div>
      <div style="height:3px;border-radius:2px;background:var(--amber);opacity:.4;margin-bottom:8px;flex-shrink:0"></div>
      <div class="expiry-list" style="max-height:320px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--b2) transparent">${expiringHTML}</div>
    </div>
          <div class="dash-card">
            <div class="dash-card-title">Distribuição por Classe</div>
            <div class="class-bars">${classHTML}</div>
          </div>
          <div class="dash-card">
            <div class="dash-card-title">Funil por Consultor</div>
            ${consultorHTML || '<div style="color:var(--t3);font-size:11px;padding:12px 0">Nenhum consultor atribuído ainda.</div>'}
          </div>
          ${zoneCardHTML}
        ${routeCardHTML}
        `;
}

// ── Float menu helpers ──────────────────────────────────────────
function toggleReportMenu() {
  document.getElementById("report-menu").classList.toggle("open");
  if (document.getElementById("report-menu").classList.contains("open"))
    setTimeout(
      () =>
        document.addEventListener("click", closeReportMenu, {
          once: true,
        }),
      10,
    );
}
function closeReportMenu() {
  document.getElementById("report-menu")?.classList.remove("open");
}
function toggleSaveMenu() {
  document.getElementById("save-menu").classList.toggle("open");
  if (document.getElementById("save-menu").classList.contains("open"))
    setTimeout(
      () => document.addEventListener("click", closeSaveMenu, { once: true }),
      10,
    );
}
function closeSaveMenu() {
  document.getElementById("save-menu")?.classList.remove("open");
}
function toggleLayerMenu() {
  document.getElementById("layer-btn").classList.toggle("open");
  document.getElementById("layer-menu").classList.toggle("open");
}
// Overlay click to close popup
function maybeclosePopup(e) {
  if (e.target === document.getElementById("overlay")) closePopup();
}

// Auto-save with indicator
// autoSaveLocal handled by v31 session engine above

// Also trigger dashboard refresh after data loads
const _origOnDataLoaded =
  typeof onDataLoaded !== "undefined" ? onDataLoaded : null;

/* ═══════════════════════════════════════
   ZONES FEATURE
═══════════════════════════════════════ */
// These must be var (not let) so tryRestoreAutoFull can access them
// zones, zoneLayerGroup, activeSetZone declared at top of script for early access
var drawControl = null;
var pendingZoneLatLngs = null;

function initZoneLayers() {
  if (!zoneLayerGroup) zoneLayerGroup = L.layerGroup().addTo(map);
}

function pointInPolygon(lat, lng, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0],
      yi = polygon[i][1];
    const xj = polygon[j][0],
      yj = polygon[j][1];
    if (
      yi > lng !== yj > lng &&
      lat < ((xj - xi) * (lng - yi)) / (yj - yi) + xi
    )
      inside = !inside;
  }
  return inside;
}

function assignZonesToData() {
  allData.forEach((d) => {
    if (!d.lat || !d.lng) return;
    d.zone = null;
    for (const z of zones) {
      if (pointInPolygon(d.lat, d.lng, z.polygon)) {
        d.zone = z.id;
        break;
      }
    }
  });
  customPins.forEach((p) => {
    if (!p.lat || !p.lng) return;
    p.zone = null;
    for (const z of zones) {
      if (pointInPolygon(p.lat, p.lng, z.polygon)) {
        p.zone = z.id;
        break;
      }
    }
  });
}

// Assign zone to a single pin (used before placeCPin)
function assignZoneToPin(pin) {
  if (!pin.lat || !pin.lng) {
    pin.zone = null;
    return;
  }
  pin.zone = null;
  for (const z of zones) {
    if (pointInPolygon(pin.lat, pin.lng, z.polygon)) {
      pin.zone = z.id;
      break;
    }
  }
}

// Map of zone id → Leaflet polygon layer (kept in sync with renderZoneLayers)
var zonePolygons = {};

// ── 1.1 + 1.2: render zones with border-only when inactive, fill when
//               selected. Called whenever activeSetZone changes.
function renderZoneLayers() {
  initZoneLayers();
  zoneLayerGroup.clearLayers();
  zonePolygons = {};
  zones.forEach((z) => {
    const isActive = activeSetZone.has(z.id);
    const poly = L.polygon(
      z.polygon.map((c) => [c[0], c[1]]),
      {
        color: z.color,
        fillColor: z.color,
        fillOpacity: isActive ? 0.18 : 0, // 1.1: fill only when selected
        weight: isActive ? 2.5 : 1.5,
        opacity: isActive ? 1 : 0.55,
        dashArray: isActive ? null : "5 4",
      },
    );
    poly.bindTooltip(z.name, {
      permanent: true,
      direction: "center",
      className: "zone-lbl",
      opacity: 0.9,
    });
    poly.on("click", () => {
      setTab("zones");
      zoneItemClick(z.id);
    });
    zoneLayerGroup.addLayer(poly);
    zonePolygons[z.id] = poly;
  });
  if (!document.getElementById("zlbl-style")) {
    const s = document.createElement("style");
    s.id = "zlbl-style";
    s.textContent =
      ".zone-lbl{background:rgba(10,12,18,.8)!important;border:none!important;box-shadow:none!important;color:#f0f2ff!important;font-family:Inter,sans-serif!important;font-size:11px!important;font-weight:700!important;padding:2px 8px!important;border-radius:6px!important}.zone-lbl::before{display:none!important}";
    document.head.appendChild(s);
  }
}

// Update fill/stroke of a single polygon without full re-render
function _updateZonePolyStyle(id) {
  const poly = zonePolygons[id];
  const z = zones.find((z) => z.id === id);
  if (!poly || !z) return;
  const isActive = activeSetZone.has(id);
  poly.setStyle({
    fillOpacity: isActive ? 0.18 : 0,
    weight: isActive ? 2.5 : 1.5,
    opacity: isActive ? 1 : 0.55,
    dashArray: isActive ? null : "5 4",
  });
}

function highlightZoneItem(id) {
  document
    .querySelectorAll("#zones-list .zone-item")
    .forEach((el) => (el.style.borderColor = ""));
  const el = document.querySelector(`#zones-list [data-id="${id}"]`);
  if (el) {
    el.style.borderColor = "var(--ind)";
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

// ── 1.3: sidebar zone card — compact by default, full detail on hover
function renderZonesList() {
  const box = document.getElementById("zones-list");
  if (!box) return;
  if (!zones.length) {
    box.innerHTML =
      '<div style="font-size:11px;color:var(--t3);text-align:center;padding:24px 0">Sem zonas criadas.<br>Clica em <b>Nova Zona</b> para desenhar.</div>';
  } else {
    box.innerHTML = zones
      .map((z) => {
        const sceCount = allData.filter((d) => d.zone === z.id).length;
        const cpinCount = customPins.filter((p) => p.zone === z.id).length;
        const totalCount = sceCount + cpinCount;
        const isActive = activeSetZone.has(z.id);

        // Hover tooltip content
        const consultStr =
          z.consultores && z.consultores.length
            ? "👤 " + z.consultores.join(", ")
            : "Sem consultor";
        const fregStr = z.freg || "—";
        const hoverTitle = [
          z.name,
          `${totalCount} imóveis (${sceCount} SCE + ${cpinCount} personalizados)`,
          `Freguesia: ${fregStr}`,
          consultStr,
        ].join("\n");

        return `<div class="zone-item" data-id="${z.id}"
                style="display:flex;align-items:center;gap:9px;padding:8px 10px;
                  background:${isActive ? "var(--ind-b)" : "var(--s2)"};
                  border:1px solid ${isActive ? "var(--ind)" : "var(--b1)"};
                  border-left:3px solid ${z.color};
                  border-radius:var(--r2);cursor:pointer;margin-bottom:4px;
                  transition:background .15s,border-color .15s"
                onclick="zoneItemClick('${z.id}')"
                title="${hoverTitle.replace(/"/g, "&quot;")}">
                <div style="flex:1;min-width:0;overflow:hidden">
                  <div style="font-size:12px;font-weight:600;color:var(--t1);
                    white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${z.name}</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:9px;
                    color:var(--t3);margin-top:2px;display:flex;gap:8px">
                    <span>🏠 ${totalCount}</span>
                    ${z.freg ? `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${z.freg}</span>` : ""}
                  </div>
                </div>
                <button onclick="event.stopPropagation();startZonePolyEdit('${z.id}')"
                  style="background:none;border:1px solid var(--b2);color:var(--t3);
                    cursor:pointer;font-size:10px;padding:3px 6px;border-radius:4px;
                    flex-shrink:0" title="Editar polígono">◇</button>
                <button onclick="event.stopPropagation();openZoneEdit('${z.id}')"
                  style="background:none;border:1px solid var(--b2);color:var(--t2);
                    cursor:pointer;font-size:10px;padding:3px 6px;border-radius:4px;
                    flex-shrink:0" title="Editar nome/cor/consultores">✏️</button>
                <button onclick="event.stopPropagation();deleteZone('${z.id}')"
                  style="background:none;border:none;color:var(--t3);cursor:pointer;
                    font-size:15px;padding:2px 4px;border-radius:4px;flex-shrink:0"
                  title="Remover zona">×</button>
              </div>`;
      })
      .join("");
  }
  const badge = document.getElementById("nav-zones-badge");
  if (badge) {
    badge.textContent = zones.length;
    badge.style.display = zones.length ? "inline" : "none";
  }
  updateZoneChips();
}

var activeZoneFilter = null;

// ── 1.2: multi-select — toggle individual zones without clearing others
function zoneItemClick(id) {
  const z = zones.find((z) => z.id === id);
  if (!z) return;

  // Pan to zone on first selection (not on deselect)
  if (!activeSetZone.has(id)) {
    try {
      map.fitBounds(L.latLngBounds(z.polygon.map((c) => [c[0], c[1]])), {
        padding: [40, 40],
      });
    } catch (e) {}
  }

  // Toggle this zone — multi-select (no clear of others)
  if (activeSetZone.has(id)) {
    activeSetZone.delete(id);
    if (activeSetZone.size === 0) {
      toast("Sem filtro de zona activo.", "inf");
    } else {
      toast(`Zona "${z.name}" removida do filtro.`, "inf");
    }
  } else {
    activeSetZone.add(id);
    toast(`Zona "${z.name}" adicionada ao filtro.`, "inf");
  }

  // Update polygon style (1.1) without full re-render
  _updateZonePolyStyle(id);

  // Sync chip visuals in both panels
  ["chips-zone", "chips-zone-f"].forEach((boxId) => {
    const box = document.getElementById(boxId);
    if (!box) return;
    box.querySelectorAll(".chip").forEach((chip) => {
      const cid = chip.getAttribute("onclick")?.match(/'([^']+)'/)?.[1];
      if (cid)
        chip.classList.toggle(
          "off",
          !activeSetZone.has(cid) && activeSetZone.size > 0,
        );
    });
  });

  // Update visual state of zone list items
  document.querySelectorAll("#zones-list [data-id]").forEach((el) => {
    const active = activeSetZone.has(el.dataset.id);
    el.style.background = active ? "var(--ind-b)" : "var(--s2)";
    el.style.borderColor = active ? "var(--ind)" : "var(--b1)";
  });

  highlightZoneItem(id);
  applyFilters();
}

// ── 1.4: edit polygon points of an existing zone using Leaflet.draw edit
var _editingZoneId = null;
var _editDrawnItems = null;
var _editDrawControl = null;
var _editTempPoly = null;

function startZonePolyEdit(id) {
  const z = zones.find((z) => z.id === id);
  if (!z) return;

  // Cancel any ongoing edit first
  if (_editingZoneId) cancelZonePolyEdit();

  _editingZoneId = id;

  // Hide the static layer for this zone while editing
  if (zonePolygons[id]) zoneLayerGroup.removeLayer(zonePolygons[id]);

  // Create an editable copy
  _editDrawnItems = new L.FeatureGroup();
  _editTempPoly = L.polygon(
    z.polygon.map((c) => [c[0], c[1]]),
    {
      color: z.color,
      fillColor: z.color,
      fillOpacity: 0.15,
      weight: 2,
    },
  );
  _editDrawnItems.addLayer(_editTempPoly);
  map.addLayer(_editDrawnItems);

  _editDrawControl = new L.Control.Draw({
    draw: false,
    edit: {
      featureGroup: _editDrawnItems,
      edit: { selectedPathOptions: { maintainColor: true, fillOpacity: 0.2 } },
      remove: false,
    },
  });
  map.addControl(_editDrawControl);

  // Auto-activate edit mode
  setTimeout(() => {
    const btn = document.querySelector(".leaflet-draw-edit-edit");
    if (btn) btn.click();
  }, 150);

  // Fit map to zone
  try {
    map.fitBounds(_editTempPoly.getBounds(), { padding: [60, 60] });
  } catch (e) {}

  toast(
    `A editar polígono de "${z.name}". Clica em ✔ para confirmar ou ✖ para cancelar.`,
    "inf",
  );

  // Listen for edit save / cancel via Leaflet.draw events
  map.once(L.Draw.Event.EDITED, (e) => {
    const layers = e.layers;
    layers.eachLayer((layer) => {
      const newLatLngs = layer.getLatLngs()[0].map((ll) => [ll.lat, ll.lng]);
      _applyZonePolyEdit(id, newLatLngs);
    });
  });
  map.once(L.Draw.Event.EDITSTOP, () => {
    // If user cancelled (no EDITED fired) — restore original
    setTimeout(() => {
      if (_editingZoneId === id) cancelZonePolyEdit();
    }, 50);
  });
}

function _applyZonePolyEdit(id, newLatLngs) {
  _cleanupZonePolyEdit();
  const z = zones.find((z) => z.id === id);
  if (!z) return;

  // 1.5: Check for overlap with other zones
  _checkZoneOverlapAfterEdit(id, newLatLngs, (confirmed) => {
    if (!confirmed) return; // user chose to re-adjust — do nothing
    z.polygon = newLatLngs;
    assignZonesToData();
    renderZoneLayers();
    renderZonesList();
    applyFilters();
    saveZonesLocal();
    autoSaveLocal();
    toast(`Polígono de "${z.name}" actualizado.`, "ok");
  });
}

function cancelZonePolyEdit() {
  _cleanupZonePolyEdit();
  renderZoneLayers(); // restore original polygon
  toast("Edição de polígono cancelada.", "inf");
}

function _cleanupZonePolyEdit() {
  if (_editDrawControl) {
    map.removeControl(_editDrawControl);
    _editDrawControl = null;
  }
  if (_editDrawnItems) {
    map.removeLayer(_editDrawnItems);
    _editDrawnItems = null;
  }
  _editTempPoly = null;
  _editingZoneId = null;
}

// ── 1.5: detect pins that would belong to multiple zones after a polygon change
//         polygonLatLngs = [[lat,lng], ...] — the NEW polygon coords
//         zoneId         = the zone being created or edited
//         cb(confirmed)  = called with true if user wants to keep, false to re-adjust
function _checkZoneOverlapAfterEdit(zoneId, polygonLatLngs, cb) {
  const otherZones = zones.filter((z) => z.id !== zoneId);
  if (!otherZones.length) {
    cb(true);
    return;
  }

  // Find all pins that are inside the new polygon AND already belong to another zone
  const conflicts = [];
  const checkPins = [
    ...allData.filter((d) => d.lat && d.lng),
    ...customPins.filter((p) => p.lat && p.lng),
  ];
  checkPins.forEach((pin) => {
    if (!pointInPolygon(pin.lat, pin.lng, polygonLatLngs)) return;
    const existingZone = otherZones.find((z) =>
      pointInPolygon(pin.lat, pin.lng, z.polygon),
    );
    if (existingZone) {
      conflicts.push({ pin, existingZone });
    }
  });

  if (!conflicts.length) {
    cb(true);
    return;
  }

  // Deduplicate by zone
  const conflictZones = [...new Set(conflicts.map((c) => c.existingZone.name))];
  const pinCount = conflicts.length;

  // Build a readable summary
  const summary = conflictZones
    .map((zn) => {
      const n = conflicts.filter((c) => c.existingZone.name === zn).length;
      return `• "${zn}" — ${n} imóvel(eis)`;
    })
    .join("\n");

  const msg =
    `⚠️ Sobreposição detectada!\n\n` +
    `${pinCount} imóvel(eis) ficaria(m) dentro de DUAS zonas:\n\n` +
    `${summary}\n\n` +
    `Clica OK para manter assim mesmo, ou Cancelar para reajustar o polígono.`;

  if (window.confirm(msg)) {
    cb(true);
  } else {
    cb(false);
    // Re-open polygon editor for this zone
    setTimeout(() => startZonePolyEdit(zoneId), 100);
  }
}

// Wrap confirmZone to also check overlap on zone creation (1.5)
// (original confirmZone is patched below after definition)

function applyZoneFilter(zoneId) {
  const cl = window.markerCluster || null;

  // — Pins SCE (allData / lMarkers) —
  Object.entries(lMarkers).forEach(([idx, m]) => {
    const d = allData[parseInt(idx)];
    if (!d) return;
    const inZone = d.zone === zoneId;
    if (cl) {
      if (inZone && !cl.hasLayer(m)) cl.addLayer(m);
      else if (!inZone && cl.hasLayer(m)) cl.removeLayer(m);
    } else {
      if (inZone && !map.hasLayer(m)) map.addLayer(m);
      else if (!inZone && map.hasLayer(m)) map.removeLayer(m);
    }
  });

  // — Pins personalizados (customPins / cpinMarkers) —
  if (window.cpinMarkers) {
    Object.entries(cpinMarkers).forEach(([id, m]) => {
      const p = customPins.find((p) => String(p.id) === String(id));
      if (!p) return;
      const inZone = p.zone === zoneId;
      if (inZone && !map.hasLayer(m)) map.addLayer(m);
      else if (!inZone && map.hasLayer(m)) map.removeLayer(m);
    });
  }

  // — Filtro da lista —
  document.querySelectorAll("#cert-list .ci").forEach((el) => {
    const idx = parseInt(el.dataset.idx);
    const d = allData[idx];
    el.style.display = !d || d.zone === zoneId ? "" : "none";
  });
}

function deleteZone(id) {
  if (!confirm("Remover esta zona?")) return;
  zones = zones.filter((z) => z.id !== id);
  assignZonesToData();
  renderZoneLayers();
  renderZonesList();
  applyFilters();
  saveZonesLocal();
  toast("Zona removida.", "inf");
}

function openZoneEdit(id) {
  const z = zones.find((z) => z.id === id);
  if (!z) return;
  // Populate edit modal
  document.getElementById("ze-id").value = id;
  document.getElementById("ze-name").value = z.name;
  document.getElementById("ze-color").value = z.color || "#6c63ff";
  document.getElementById("ze-freg").value = z.freg || "";
  // Consultores chips
  renderZoneConsultoresEdit(z);
  document.getElementById("zone-edit-overlay").classList.add("open");
}

function closeZoneEdit() {
  document.getElementById("zone-edit-overlay").classList.remove("open");
}

function saveZoneEdit() {
  const id = document.getElementById("ze-id").value;
  const z = zones.find((z) => z.id === id);
  if (!z) return;
  z.name = document.getElementById("ze-name").value.trim() || z.name;
  z.color = document.getElementById("ze-color").value;
  z.freg = document.getElementById("ze-freg").value.trim();
  // Save selected consultores
  z.consultores = Array.from(
    document.querySelectorAll("#ze-consult-list input[type=checkbox]:checked"),
  ).map((cb) => cb.value);
  closeZoneEdit();
  renderZoneLayers();
  renderZonesList();
  assignZonesToData();
  autoSaveLocal();
  toast('Zona "' + z.name + '" actualizada.', "ok");
}

function renderZoneConsultoresEdit(z) {
  const box = document.getElementById("ze-consult-list");
  if (!box) return;
  const sel = z.consultores || [];
  if (!consultoresArr.length) {
    box.innerHTML =
      '<div style="font-size:11px;color:var(--t3)">Nenhum consultor carregado.</div>';
    return;
  }
  box.innerHTML = consultoresArr
    .map((c) => {
      const nome = c.nome || c.id;
      const checked = sel.includes(nome) ? "checked" : "";
      return `<label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;padding:4px 0">
            <input type="checkbox" value="${nome}" ${checked} style="accent-color:var(--ind)"> ${nome}
          </label>`;
    })
    .join("");
}

function startZoneDraw() {
  initZoneLayers();
  if (drawControl) {
    map.removeControl(drawControl);
    drawControl = null;
  }
  const drawnItems = new L.FeatureGroup();
  map.addLayer(drawnItems);
  drawControl = new L.Control.Draw({
    draw: {
      polygon: {
        shapeOptions: {
          color: "#6c63ff",
          fillColor: "#6c63ff",
          fillOpacity: 0.15,
          weight: 2,
        },
      },
      polyline: false,
      rectangle: false,
      circle: false,
      marker: false,
      circlemarker: false,
    },
    edit: { featureGroup: drawnItems, edit: false, remove: false },
  });
  map.addControl(drawControl);
  setTimeout(() => {
    const btn = document.querySelector(".leaflet-draw-draw-polygon");
    if (btn) btn.click();
  }, 150);
  map.once(L.Draw.Event.CREATED, (e) => {
    pendingZoneLatLngs = e.layer.getLatLngs()[0].map((ll) => [ll.lat, ll.lng]);
    map.removeLayer(drawnItems);
    map.removeControl(drawControl);
    drawControl = null;
    const ov = document.getElementById("zone-modal-overlay");
    ov.style.opacity = "1";
    ov.style.pointerEvents = "all";
    document.getElementById("zone-modal-name").focus();
  });
  toast("Clica no mapa para desenhar. Duplo-clique para terminar.", "inf");
}

function confirmZone() {
  const name = document.getElementById("zone-modal-name").value.trim();
  if (!name) {
    document.getElementById("zone-modal-name").focus();
    return;
  }
  const color = document.getElementById("zone-modal-color").value;
  const freg = document.getElementById("zone-modal-freg").value.trim();
  if (!pendingZoneLatLngs) return;

  const newLatLngs = pendingZoneLatLngs;

  // Close modal immediately
  const ov = document.getElementById("zone-modal-overlay");
  ov.style.opacity = "0";
  ov.style.pointerEvents = "none";
  document.getElementById("zone-modal-name").value = "";
  document.getElementById("zone-modal-freg").value = "";

  // 1.5: check overlap before committing
  _checkZoneOverlapAfterEdit("__new__", newLatLngs, (confirmed) => {
    if (!confirmed) {
      // User wants to re-draw — restart draw tool
      pendingZoneLatLngs = null;
      // Re-open the draw tool after a short delay
      setTimeout(() => startZoneDraw(), 200);
      return;
    }
    // Commit the new zone
    pendingZoneLatLngs = null;
    const newZone = {
      id: "zone_" + Date.now(),
      name,
      color,
      freg,
      polygon: newLatLngs,
    };
    zones.push(newZone);
    assignZonesToData();
    renderZoneLayers();
    renderZonesList();
    applyFilters();
    saveZonesLocal();
    toast('Zona "' + name + '" criada.', "ok");
  });
}

function cancelZone() {
  pendingZoneLatLngs = null;
  const ov = document.getElementById("zone-modal-overlay");
  ov.style.opacity = "0";
  ov.style.pointerEvents = "none";
  document.getElementById("zone-modal-name").value = "";
  document.getElementById("zone-modal-freg").value = "";
}

document
  .getElementById("zone-modal-overlay")
  .addEventListener("click", function (e) {
    if (e.target === this) cancelZone();
  });
document.getElementById("zone-modal-name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") confirmZone();
  if (e.key === "Escape") cancelZone();
});

// ══════════════════════════════════════════════════════════════
// FREGUESIA LAYER SYSTEM — separate from zones
// Shows administrative borders only (no fill, no zone behaviour)
// ══════════════════════════════════════════════════════════════

// Pre-loaded data for the 54 freguesias da RAM
// FREGUESIAS_RAM declared in separate <script> above

// freg_data, freg_visible, activeSetFreg declared at top of script for early access

var freg_layerGroup = null;

function initFregLayers() {
  if (!freg_layerGroup) {
    freg_layerGroup = L.layerGroup().addTo(map);
  }
}

function renderFregLayers() {
  initFregLayers();
  freg_layerGroup.clearLayers();
  if (!freg_visible || !freg_data.length) return;
  freg_data.forEach((f) => {
    f.polygons.forEach((ring) => {
      const poly = L.polygon(ring, {
        color: "#e53e3e", // red border
        weight: 1.8,
        opacity: 0.7,
        fill: false, // NO fill
        interactive: false, // NO click events
      });
      // NO tooltip — clean map
      freg_layerGroup.addLayer(poly);
    });
  });
  // Inject tooltip CSS if not already done
  if (!document.getElementById("freg-style")) {
    const s = document.createElement("style");
    s.id = "freg-style";
    s.textContent =
      ".freg-lbl{background:rgba(10,12,18,.75)!important;border:none!important;box-shadow:none!important;color:#a78bfa!important;font-family:Inter,sans-serif!important;font-size:10px!important;font-weight:600!important;padding:2px 7px!important;border-radius:4px!important;pointer-events:none!important}.freg-lbl::before{display:none!important}";
    document.head.appendChild(s);
  }
}

// Load the embedded RAM parishes data — called automatically on init
function loadFregData(data) {
  freg_data = data;
  freg_visible = true;
  renderFregLayers();
  buildFregChips();
  const grp = document.getElementById("filt-group-freg");
  if (grp) grp.style.display = "";
  // Update toggle button label
  const btn = document.getElementById("btn-freg-toggle");
  if (btn) btn.textContent = "👁 Fronteiras: ON";
}

// Build filter chips for freguesias
function buildFregChips() {
  const box = document.getElementById("chips-freg");
  if (!box) return;
  box.innerHTML = freg_data
    .map((f) => {
      const isOn = activeSetFreg.size === 0 || activeSetFreg.has(f.nome);
      return `<div class="chip${isOn ? "" : " off"}"
            onclick="toggleFregChip('${f.nome.replace(/'/g, "\'")}',this)"
            style="font-size:9px;padding:2px 7px">${f.nome}</div>`;
    })
    .join("");
}

function toggleFregChip(nome, el) {
  if (activeSetFreg.has(nome)) {
    activeSetFreg.delete(nome);
    el.classList.add("off");
  } else {
    activeSetFreg.add(nome);
    el.classList.remove("off");
  }
  applyFilters();
}

// Check if a lat/lng point is inside any selected freguesia
function pinInSelectedFreg(lat, lng) {
  if (activeSetFreg.size === 0) return true; // no filter = all visible
  for (const f of freg_data) {
    if (!activeSetFreg.has(f.nome)) continue;
    for (const ring of f.polygons) {
      if (pointInPolygon(lat, lng, ring)) return true;
    }
  }
  return false;
}

// Determine which freguesia a point belongs to
function getFreguesia(lat, lng) {
  for (const f of freg_data) {
    for (const ring of f.polygons) {
      if (pointInPolygon(lat, lng, ring)) return f.nome;
    }
  }
  return null;
}

// ── KMZ/KML/GeoJSON importer ──────────────────────────────────
function importZonesGeoJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";

  const ext = file.name.split(".").pop().toLowerCase();

  if (ext === "kmz") {
    // KMZ = ZIP with doc.kml inside — requires JSZip
    if (typeof JSZip === "undefined") {
      toast("JSZip não carregado. Tenta novamente.", "err");
      return;
    }
    file.arrayBuffer().then((buf) => {
      JSZip.loadAsync(buf)
        .then((zip) => {
          const kmlFile = Object.values(zip.files).find((f) =>
            f.name.endsWith(".kml"),
          );
          if (!kmlFile) {
            toast("KMZ inválido: sem ficheiro KML.", "err");
            return;
          }
          kmlFile.async("string").then((kmlText) => importFromKML(kmlText));
        })
        .catch((err) => toast("Erro ao ler KMZ: " + err.message, "err"));
    });
  } else if (ext === "kml") {
    const reader = new FileReader();
    reader.onload = (e) => importFromKML(e.target.result);
    reader.readAsText(file, "UTF-8");
  } else {
    // GeoJSON / JSON
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        importFromGeoJSON(JSON.parse(e.target.result));
      } catch (err) {
        toast("Erro ao ler GeoJSON: " + err.message, "err");
      }
    };
    reader.readAsText(file, "UTF-8");
  }
}

// Parse KML text and import as zones
function importFromKML(kmlText, asFreguesia) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(kmlText, "text/xml");

    function getCoords(coordText) {
      return coordText
        .trim()
        .split(/\s+/)
        .map((pt) => {
          const p = pt.split(",");
          return p.length >= 2 ? [parseFloat(p[1]), parseFloat(p[0])] : null;
        })
        .filter(Boolean);
    }
    function simplifyRing(ring, max = 150) {
      if (ring.length <= max) return ring;
      const step = ring.length / max;
      const s = Array.from(
        { length: max },
        (_, i) => ring[Math.floor(i * step)],
      );
      s.push(s[0]);
      return s;
    }

    // Extract all placemarks with their names and polygon rings
    const placemarks = Array.from(doc.querySelectorAll("Placemark"));
    const items = [];
    placemarks.forEach((pm) => {
      const nameEl = pm.querySelector("name");
      const name = nameEl ? nameEl.textContent.trim() : "?";
      const polys = [];
      pm.querySelectorAll("outerBoundaryIs coordinates").forEach((el) => {
        const ring = simplifyRing(getCoords(el.textContent));
        if (ring.length >= 3) polys.push(ring);
      });
      if (polys.length) items.push({ name, polygons: polys });
    });

    if (!items.length) {
      toast("Nenhum polígono encontrado no ficheiro.", "err");
      return;
    }

    // Show selection dialog
    showKMLImportDialog(items);
  } catch (err) {
    toast("Erro ao ler KML: " + err.message, "err");
  }
}

// Show dialog to select which KML placemarks to import (as zones or as freg boundaries)
function showKMLImportDialog(items) {
  const overlay = document.getElementById("kml-import-overlay");
  const list = document.getElementById("kml-import-list");
  if (!overlay || !list) {
    toast("Dialog não encontrado.", "err");
    return;
  }
  list.innerHTML = items
    .map(
      (item, i) =>
        `<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:12px;border:1px solid var(--b1);background:var(--s2);margin-bottom:4px">
            <input type="checkbox" value="${i}" checked style="accent-color:var(--ind);flex-shrink:0">
            <span style="flex:1">${item.name}</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:9px;color:var(--t3)">${item.polygons.length} pol.</span>
          </label>`,
    )
    .join("");
  // Store items for use by confirm
  overlay._items = items;
  overlay.classList.add("open");
}

function confirmKMLImport(asZones) {
  const overlay = document.getElementById("kml-import-overlay");
  if (!overlay) return;
  const items = overlay._items || [];
  const checked = Array.from(
    overlay.querySelectorAll("#kml-import-list input:checked"),
  ).map((cb) => parseInt(cb.value));
  const selected = checked.map((i) => items[i]).filter(Boolean);
  overlay.classList.remove("open");

  if (!selected.length) {
    toast("Nenhum item seleccionado.", "inf");
    return;
  }

  const COLORS = [
    "#6c63ff",
    "#f59e0b",
    "#10b981",
    "#ef4444",
    "#3b82f6",
    "#ec4899",
    "#84cc16",
  ];

  if (asZones) {
    // Import as zones (with fill, legend, filter behaviour)
    selected.forEach((item, ci) => {
      // Use only the main (largest) polygon
      const mainPoly = item.polygons.reduce((a, b) =>
        a.length > b.length ? a : b,
      );
      zones.push({
        id: "zone_" + Date.now() + "_" + ci,
        name: item.name,
        color: COLORS[ci % COLORS.length],
        freg: "",
        consultores: [],
        polygon: mainPoly,
      });
    });
    assignZonesToData();
    renderZoneLayers();
    renderZonesList();
    applyFilters();
    saveZonesLocal();
    toast(selected.length + " zona(s) importada(s).", "ok");
  } else {
    // Import as freguesia boundaries (red borders, no fill, filterable)
    const newFreg = selected.map((item) => ({
      nome: item.name,
      polygons: item.polygons,
    }));
    // Merge with existing freg_data (avoid duplicates by name)
    const existing = new Set(freg_data.map((f) => f.nome));
    newFreg.forEach((f) => {
      if (!existing.has(f.nome)) freg_data.push(f);
    });
    freg_visible = true;
    renderFregLayers();
    buildFregChips();
    const grp = document.getElementById("filt-group-freg");
    if (grp) grp.style.display = "";
    const btn = document.getElementById("btn-freg-toggle");
    if (btn) btn.textContent = "👁 Fronteiras: ON";
    toast(newFreg.length + " fronteira(s) de freguesia importada(s).", "ok");
  }
}

function importFromGeoJSON(gj) {
  const features =
    gj.type === "FeatureCollection"
      ? gj.features
      : gj.type === "Feature"
        ? [gj]
        : [];
  let count = 0;
  const COLORS = [
    "#6c63ff",
    "#f59e0b",
    "#10b981",
    "#ef4444",
    "#3b82f6",
    "#ec4899",
    "#84cc16",
  ];
  features.forEach((f) => {
    if (!f.geometry) return;
    const rings =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates[0]]
        : f.geometry.type === "MultiPolygon"
          ? f.geometry.coordinates.map((p) => p[0])
          : [];
    if (!rings.length) return;
    const name =
      (f.properties && (f.properties.name || f.properties.nome)) ||
      "Zona " + (zones.length + 1);
    const color =
      (f.properties && f.properties.color) ||
      COLORS[zones.length % COLORS.length];
    const freg =
      (f.properties && (f.properties.freg || f.properties.freguesia)) || "";
    // Use only the first ring for zones (largest polygon)
    zones.push({
      id: "zone_" + Date.now() + "_" + count,
      name,
      color,
      freg,
      polygon: rings[0].map((c) => [c[1], c[0]]),
    });
    count++;
  });
  assignZonesToData();
  renderZoneLayers();
  renderZonesList();
  applyFilters();
  saveZonesLocal();
  toast(count + " zona(s) importada(s).", "ok");
}

function exportZonesGeoJSON() {
  if (!zones.length) {
    toast("Sem zonas para exportar.", "inf");
    return;
  }
  const gj = {
    type: "FeatureCollection",
    features: zones.map((z) => ({
      type: "Feature",
      properties: { name: z.name, color: z.color, freg: z.freg || "" },
      geometry: {
        type: "Polygon",
        coordinates: [z.polygon.map((c) => [c[1], c[0]])],
      },
    })),
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(gj, null, 2)], { type: "application/json" }),
  );
  a.download = "zonas_mipa.geojson";
  a.click();
  toast("GeoJSON exportado.", "ok");
}

function updateZoneChips() {
  // Build chips HTML for zone filter
  const chipHTML = zones
    .map((z) => {
      const isOn = activeSetZone.size === 0 || activeSetZone.has(z.id);
      return `<div class="chip${isOn ? "" : " off"}"
            style="border-color:${z.color}44;background:${z.color}22;color:${z.color}"
            onclick="toggleZoneChip('${z.id}',this)">${z.name}</div>`;
    })
    .join("");
  // Populate filter panel chips (chips-zone-f)
  const boxF = document.getElementById("chips-zone-f");
  if (boxF) boxF.innerHTML = chipHTML;
  // Also populate legacy chips-zone if present
  const box = document.getElementById("chips-zone");
  if (box) box.innerHTML = chipHTML;
  // Show/hide filter group
  const grp = document.getElementById("filt-group-zone");
  if (grp) grp.style.display = zones.length ? "" : "none";
}

function toggleZoneChip(id, el) {
  if (activeSetZone.has(id)) {
    activeSetZone.delete(id);
    el.classList.add("off");
  } else {
    activeSetZone.add(id);
    el.classList.remove("off");
  }
  // Sync both chips-zone and chips-zone-f visual state
  ["chips-zone", "chips-zone-f"].forEach((boxId) => {
    const box = document.getElementById(boxId);
    if (!box) return;
    box.querySelectorAll(".chip").forEach((chip) => {
      const cid = chip.getAttribute("onclick")?.match(/'([^']+)'/)?.[1];
      if (cid)
        chip.classList.toggle(
          "off",
          activeSetZone.size > 0 && !activeSetZone.has(cid),
        );
    });
  });
  applyFilters();
}

function saveZonesLocal() {
  try {
    localStorage.setItem("mipa_zones", JSON.stringify(zones));
  } catch (e) {}
}
function loadZonesLocal() {
  try {
    const r = localStorage.getItem("mipa_zones");
    if (r) zones = JSON.parse(r);
  } catch (e) {}
}

// Patch setTab to show/hide zones and routes panels
const _zt_origSetTab = setTab;
setTab = function (tab) {
  _zt_origSetTab(tab);
  const pz = document.getElementById("panel-zones");
  if (pz) pz.style.display = tab === "zones" ? "flex" : "none";
  const pr = document.getElementById("panel-routes");
  if (pr) pr.style.display = tab === "routes" ? "flex" : "none";
  document.querySelectorAll(".sb-tab").forEach((t) => {
    if (t.id === "tab-zones") t.classList.toggle("active", tab === "zones");
    if (t.id === "tab-routes") t.classList.toggle("active", tab === "routes");
  });
};

// Patch onDataLoaded to re-assign zones after data load
const _zt_origOnDataLoaded = onDataLoaded;
onDataLoaded = function () {
  _zt_origOnDataLoaded();
  if (zones.length) {
    assignZonesToData();
    renderZoneLayers();
    renderZonesList();
  }
};

// Patch autoSaveLocal to also save zones
const _zt_origAutoSave = autoSaveLocal;
autoSaveLocal = function () {
  _zt_origAutoSave();
  saveZonesLocal();
};

function toggleFregVisibility() {
  freg_visible = !freg_visible;
  renderFregLayers();
  const btn = document.getElementById("btn-freg-toggle");
  if (btn) btn.textContent = "👁 Fronteiras: " + (freg_visible ? "ON" : "OFF");
}

// ── Helper: get zone name by id ────────────────────────────────
function getZoneName(zoneId) {
  if (!zoneId) return null;
  const z = zones.find((z) => z.id === zoneId);
  return z ? z.name : null;
}

// Init
(function () {
  loadZonesLocal();
  const t = setInterval(() => {
    if (window.map) {
      clearInterval(t);
      initZoneLayers();
      initFregLayers();
      if (zones.length) {
        renderZoneLayers();
        renderZonesList();
      }
      const grp = document.getElementById("filt-group-zone");
      if (grp) grp.style.display = zones.length ? "" : "none";

      // ── AUTO-LOAD FREGUESIAS ──────────────────────────────────
      // FREGUESIAS_RAM is always available (static file).
      // Load silently on every startup — no user action required.
      if (typeof FREGUESIAS_RAM !== "undefined" && FREGUESIAS_RAM.length) {
        loadFregData(FREGUESIAS_RAM);
      }

      // ── SESSION-START ZONE REFRESH ────────────────────────────
      // After all data and zones are loaded, do a full re-assignment
      // so that pins which existed before zones were created also get
      // their zone property updated. This runs once per session start.
      if (zones.length) {
        setTimeout(() => {
          assignZonesToData();
          renderZonesList(); // update counts
        }, 600); // small delay to let tryRestoreAutoFull finish first
      }
    }
  }, 200);
})();
// Zone filter integrated directly into applyFilters above

// ═══════════════════════════════════════════════════════════════
// 16. ROUTES — Planeamento de rotas de prospeção
//
// Estrutura de dados:
// route = {
//   id, name, zoneId, zoneName, createdAt, status,
//   segments: [{
//     consultorId, consultorName,
//     stops: [{
//       type: 'sce'|'cpin', idx|pinId,
//       morada, lat, lng,
//       status: 'pending'|'visited'|'no_answer'|'not_home',
//       note: ''
//     }]
//   }]
// }
// ═══════════════════════════════════════════════════════════════

var _routeLayerGroup = null; // Leaflet layer for route lines on map
var _activeRouteId = null; // currently previewed route on map

// ── Haversine distance in metres ──────────────────────────────
function _routeDist(a, b) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sa =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(sa), Math.sqrt(1 - sa));
}

// ── Nearest-neighbour TSP starting from NW corner ─────────────
function _nnRoute(pins) {
  if (!pins.length) return [];
  // Start from northernmost-westernmost pin
  const sorted = [...pins].sort((a, b) => b.lat - a.lat || a.lng - b.lng);
  const remaining = [...sorted];
  const route = [remaining.shift()];
  while (remaining.length) {
    const last = route[route.length - 1];
    let minDist = Infinity,
      minIdx = 0;
    remaining.forEach((p, i) => {
      const d = _routeDist(last, p);
      if (d < minDist) {
        minDist = d;
        minIdx = i;
      }
    });
    route.push(remaining.splice(minIdx, 1)[0]);
  }
  return route;
}

// ── Normalise street name for grouping ────────────────────────
function _normStreet(morada) {
  if (!morada) return "__sem_rua__";
  let s = morada.trim().toUpperCase();
  // Expand common abbreviations
  s = s.replace(/\bR\b\.?\s+/g, "RUA ");
  s = s.replace(/\bBC\b\.?\s+/g, "BECO ");
  s = s.replace(/\bAV\b\.?\s+/g, "AVENIDA ");
  s = s.replace(/\bTRAV\b\.?\s+/g, "TRAVESSA ");
  s = s.replace(/\bCAM\b\.?\s+/g, "CAMINHO ");
  // Extract just the street portion (up to first number)
  const m = s.match(
    /^((?:RUA|CAMINHO|TRAVESSA|ESTRADA|LARGO|BECO|AVENIDA|CALÇADA|PRACETA|RAMPA|RAMPAS?)\s+[^,\d]+?)(?:\s+(?:Nº|N\.?º?|N°|\d).*)?$/,
  );
  return m ? m[1].trim() : s.split(/[\d,]/)[0].trim().substring(0, 40);
}

// ── Extract house number for secondary sort within street ─────
function _houseNum(morada) {
  const m = (morada || "").match(/\b(\d+)\b/);
  return m ? parseInt(m[1]) : 9999;
}

// ── Build stops from zone pins ────────────────────────────────
function _buildStopsForZone(zoneId) {
  const scePins = allData
    .filter((d) => d.zone === zoneId && d.lat && d.lng)
    .map((d) => ({
      type: "sce",
      idx: d.idx,
      morada: d.morada || "",
      lat: d.lat,
      lng: d.lng,
      consultor: d.consultor || "",
      pipeline: d.pipeline || "prospecto",
    }));
  const cpPins = customPins
    .filter((p) => p.zone === zoneId && p.lat && p.lng)
    .map((p) => ({
      type: "cpin",
      pinId: p.id,
      morada: p.morada || "",
      lat: p.lat,
      lng: p.lng,
      consultor: p.consultor || "",
      pipeline: p.pipeline || "prospecto",
    }));
  return [...scePins, ...cpPins];
}

// ── Distribute stops between consultores ──────────────────────
// Strategy: geographic split — divide bounding box into N vertical slices
function _distributeStops(stops, consultorIds) {
  if (!consultorIds.length) return [{ consultorId: "", stops }];
  if (consultorIds.length === 1)
    return [{ consultorId: consultorIds[0], stops: _nnRoute(stops) }];

  // Sort by longitude (west→east), split into equal slices per consultor
  const sorted = [...stops].sort((a, b) => a.lng - b.lng);
  const sliceSize = Math.ceil(sorted.length / consultorIds.length);
  return consultorIds.map((cid, i) => {
    const slice = sorted.slice(i * sliceSize, (i + 1) * sliceSize);
    return { consultorId: cid, stops: _nnRoute(slice) };
  });
}

// ── Generate a new route plan ─────────────────────────────────
function generateRoute(zoneId, consultorIds, routeName) {
  const zone = zones.find((z) => z.id === zoneId);
  if (!zone) {
    toast("Zona não encontrada.", "err");
    return;
  }

  const rawStops = _buildStopsForZone(zoneId);
  if (!rawStops.length) {
    toast("Sem imóveis com localização nesta zona.", "inf");
    return;
  }

  const segments = _distributeStops(rawStops, consultorIds).map((seg) => {
    const consultor = consultoresArr.find((c) => c.id === seg.consultorId) || {
      nome: seg.consultorId || "Sem consultor",
    };
    // Group stops by street for display, keep NN order
    const stops = seg.stops.map((s, order) => ({
      ...s,
      order,
      street: _normStreet(s.morada),
      houseNum: _houseNum(s.morada),
      status: "pending",
      note: "",
    }));
    return {
      consultorId: seg.consultorId,
      consultorName: consultor.nome || consultor.Nome || seg.consultorId,
      stops,
    };
  });

  // Compute stats
  const totalStops = segments.reduce((n, s) => n + s.stops.length, 0);
  const totalDist = segments.reduce((n, seg) => {
    for (let i = 0; i < seg.stops.length - 1; i++)
      n += _routeDist(seg.stops[i], seg.stops[i + 1]);
    return n;
  }, 0);

  const route = {
    id: "route_" + Date.now(),
    name:
      routeName ||
      `Rota ${zone.name} — ${new Date().toLocaleDateString("pt-PT")}`,
    zoneId,
    zoneName: zone.name,
    zoneColor: zone.color,
    createdAt: new Date().toISOString(),
    status: "active",
    totalStops,
    totalDistM: Math.round(totalDist),
    segments,
  };

  routes.push(route);
  autoSaveLocal();
  renderRoutesList();
  setTab("routes");
  toast(
    `Rota "${route.name}" criada — ${totalStops} imóveis, ≈${Math.round((totalDist / 1000) * 10) / 10} km.`,
    "ok",
  );
  return route;
}

// ── Render routes list in sidebar ─────────────────────────────
function renderRoutesList() {
  const box = document.getElementById("routes-list");
  if (!box) return;

  if (!routes.length) {
    box.innerHTML = `<div style="font-size:11px;color:var(--t3);text-align:center;padding:24px 12px">
            Sem rotas criadas.<br>Clica em <b>+ Nova Rota</b> para planear.
          </div>`;
    return;
  }

  box.innerHTML = routes
    .map((r) => {
      const done = r.segments.reduce(
        (n, s) => n + s.stops.filter((st) => st.status !== "pending").length,
        0,
      );
      const total = r.totalStops;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const distKm = (r.totalDistM / 1000).toFixed(1);
      const statusCls =
        r.status === "completed" ? "color:var(--green)" : "color:var(--amber)";
      const dateStr = new Date(r.createdAt).toLocaleDateString("pt-PT");

      return `<div class="route-card" data-id="${r.id}">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <div style="width:10px;height:10px;border-radius:50%;background:${r.zoneColor};flex-shrink:0"></div>
              <div style="flex:1;font-size:12px;font-weight:600;color:var(--t1);
                white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.name}</div>
              <span style="font-size:9px;font-family:'JetBrains Mono',monospace;${statusCls}">
                ${r.status === "completed" ? "✔ concluída" : "activa"}
              </span>
            </div>
            <div style="display:flex;gap:10px;font-size:9px;color:var(--t3);font-family:'JetBrains Mono',monospace;margin-bottom:7px">
              <span>🏠 ${total}</span>
              <span>📍 ${distKm} km</span>
              <span>👤 ${r.segments.length}</span>
              <span>📅 ${dateStr}</span>
            </div>
            <div style="background:var(--s3);border-radius:3px;height:4px;margin-bottom:8px;overflow:hidden">
              <div style="height:100%;width:${pct}%;background:var(--green);border-radius:3px;transition:width .3s"></div>
            </div>
            <div style="font-size:9px;color:var(--t3);margin-bottom:8px">${done}/${total} visitados (${pct}%)</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              <button onclick="openRouteDetail('${r.id}')"
                style="flex:1;padding:5px 8px;background:var(--ind-g);border:1px solid rgba(108,99,255,.3);
                  border-radius:var(--r1);color:#a78bfa;font-size:10px;font-weight:600;cursor:pointer;
                  font-family:inherit">
                📋 Ver rota
              </button>
              <button onclick="previewRouteOnMap('${r.id}')"
                style="padding:5px 8px;background:var(--s3);border:1px solid var(--b2);
                  border-radius:var(--r1);color:var(--t2);font-size:10px;cursor:pointer;font-family:inherit"
                title="Ver no mapa">🗺️</button>
              <button onclick="printRoute('${r.id}')"
                style="padding:5px 8px;background:var(--s3);border:1px solid var(--b2);
                  border-radius:var(--r1);color:var(--t2);font-size:10px;cursor:pointer;font-family:inherit"
                title="Imprimir">🖨️</button>
              <button onclick="deleteRoute('${r.id}')"
                style="padding:5px 8px;background:none;border:none;color:var(--t3);
                  font-size:13px;cursor:pointer" title="Eliminar">×</button>
            </div>
          </div>`;
    })
    .join("");

  // Update nav badge
  const badge = document.getElementById("nav-routes-badge");
  if (badge) {
    badge.textContent = routes.length;
    badge.style.display = routes.length ? "inline" : "none";
  }
}
function openNewRouteModal() {
  if (!zones.length) {
    toast("Cria primeiro pelo menos uma zona.", "inf");
    return;
  }
  const ov = document.getElementById("route-modal-overlay");
  if (!ov) return;

  // Populate zone select
  const zSel = document.getElementById("rm-zone");
  zSel.innerHTML = zones
    .map((z) => {
      const cnt =
        allData.filter((d) => d.zone === z.id && d.lat).length +
        customPins.filter((p) => p.zone === z.id && p.lat).length;
      return `<option value="${z.id}">${z.name} (${cnt} imóveis)</option>`;
    })
    .join("");

  // Populate consultor checkboxes
  const cBox = document.getElementById("rm-consultores");
  if (!consultoresArr.length) {
    cBox.innerHTML =
      '<div style="font-size:11px;color:var(--t3)">Nenhum consultor carregado.</div>';
  } else {
    cBox.innerHTML = consultoresArr
      .map((c) => {
        const nome = c.nome || c.Nome || c.id;
        return `<label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;padding:3px 0">
              <input type="checkbox" value="${c.id}" checked style="accent-color:var(--ind)"> ${nome}
            </label>`;
      })
      .join("");
  }

  // Default route name
  document.getElementById("rm-name").value = "";
  document.getElementById("rm-name").placeholder =
    `Rota ${zones.find((z) => z.id === zSel.value)?.name || ""} — ${new Date().toLocaleDateString("pt-PT")}`;

  // Update placeholder when zone changes
  zSel.onchange = () => {
    const z = zones.find((z) => z.id === zSel.value);
    document.getElementById("rm-name").placeholder =
      `Rota ${z?.name || ""} — ${new Date().toLocaleDateString("pt-PT")}`;
  };

  ov.classList.add("open");
}

function closeNewRouteModal() {
  document.getElementById("route-modal-overlay")?.classList.remove("open");
}

function confirmNewRoute() {
  const zoneId = document.getElementById("rm-zone").value;
  const name = document.getElementById("rm-name").value.trim();
  const cids = Array.from(
    document.querySelectorAll("#rm-consultores input[type=checkbox]:checked"),
  ).map((cb) => cb.value);
  closeNewRouteModal();
  generateRoute(zoneId, cids, name || null);
}

// ── Route detail modal ────────────────────────────────────────
function openRouteDetail(routeId) {
  const route = routes.find((r) => r.id === routeId);
  if (!route) return;
  const ov = document.getElementById("route-detail-overlay");
  if (!ov) return;

  document.getElementById("rd-title").textContent = route.name;

  const body = document.getElementById("rd-body");
  body.innerHTML = route.segments
    .map((seg, si) => {
      // Group stops by street
      const byStreet = {};
      seg.stops.forEach((st) => {
        if (!byStreet[st.street]) byStreet[st.street] = [];
        byStreet[st.street].push(st);
      });

      const streetBlocks = Object.entries(byStreet)
        .map(([street, stops]) => {
          const stopRows = stops
            .map((st) => {
              const stIcon =
                {
                  pending: "⬜",
                  visited: "✅",
                  no_answer: "❓",
                  not_home: "🔒",
                }[st.status] || "⬜";
              const stColor = {
                pending: "var(--t3)",
                visited: "var(--green)",
                no_answer: "var(--amber)",
                not_home: "var(--red)",
              }[st.status];
              return `<div class="rd-stop" data-rid="${routeId}" data-si="${si}" data-staddr="${st.morada.replace(/"/g, "&quot;")}"
                style="display:flex;align-items:flex-start;gap:8px;padding:5px 8px;border-radius:5px;
                  cursor:pointer;transition:background .12s"
                onmouseenter="this.style.background='var(--s3)'" onmouseleave="this.style.background=''"
                onclick="cycleStopStatus('${routeId}',${si},'${st.morada.replace(/'/g, "\\'")}',this)">
                <span style="font-size:14px;flex-shrink:0;margin-top:1px">${stIcon}</span>
                <div style="flex:1;min-width:0">
                  <div style="font-size:11px;color:${stColor};line-height:1.3">${st.morada || "(sem morada)"}</div>
                  ${st.note ? `<div style="font-size:10px;color:var(--t3);margin-top:2px">📝 ${st.note}</div>` : ""}
                </div>
                <div style="font-size:9px;color:var(--t3);flex-shrink:0;font-family:'JetBrains Mono',monospace">#${st.order + 1}</div>
              </div>`;
            })
            .join("");

          const doneInStreet = stops.filter(
            (s) => s.status !== "pending",
          ).length;
          return `<div style="margin-bottom:10px">
              <div style="font-size:9px;font-weight:700;letter-spacing:.08em;color:var(--t3);
                text-transform:uppercase;padding:0 8px;margin-bottom:3px;display:flex;
                align-items:center;gap:6px">
                <span style="flex:1">${street === "__sem_rua__" ? "(morada não identificada)" : street}</span>
                <span style="font-family:'JetBrains Mono',monospace">${doneInStreet}/${stops.length}</span>
              </div>
              ${stopRows}
            </div>`;
        })
        .join("");

      const segDone = seg.stops.filter((s) => s.status !== "pending").length;
      const segTotal = seg.stops.length;
      const segPct = segTotal ? Math.round((segDone / segTotal) * 100) : 0;
      const segDist =
        seg.stops.length > 1
          ? seg.stops.reduce(
              (n, s, i) => (i === 0 ? n : n + _routeDist(seg.stops[i - 1], s)),
              0,
            )
          : 0;

      return `<div style="margin-bottom:18px">
            <div style="display:flex;align-items:center;gap:8px;padding:10px 8px 6px;
              border-top:1px solid var(--b1);margin-bottom:4px">
              <div style="font-size:13px;font-weight:700;color:var(--t1);flex:1">
                👤 ${seg.consultorName}
              </div>
              <div style="font-size:9px;color:var(--t3);font-family:'JetBrains Mono',monospace">
                ${segTotal} imóveis · ≈${(segDist / 1000).toFixed(1)} km
              </div>
            </div>
            <div style="background:var(--s3);border-radius:3px;height:3px;margin:0 8px 8px;overflow:hidden">
              <div style="height:100%;width:${segPct}%;background:var(--green);border-radius:3px"></div>
            </div>
            <div>${streetBlocks}</div>
          </div>`;
    })
    .join("");

  ov.classList.add("open");

  // Store active route id for stop cycling
  ov.dataset.routeId = routeId;

  // Build print selector bar — Todos + one button per consultor
  const SEG_COLORS = [
    "#6c63ff",
    "#f59e0b",
    "#10b981",
    "#ef4444",
    "#3b82f6",
    "#ec4899",
  ];
  const bar = document.getElementById("rd-print-bar");
  if (bar) {
    const tabs = [
      { label: "Todos", segIdx: null, color: null },
      ...route.segments.map((seg, si) => ({
        label:
          seg.consultorName.split(" ")[0] +
          " " +
          (seg.consultorName.split(" ")[1] || ""),
        segIdx: si,
        color: SEG_COLORS[si % SEG_COLORS.length],
        done: seg.stops.filter((s) => s.status !== "pending").length,
        total: seg.stops.length,
      })),
    ];
    bar.innerHTML = `
      <div style="padding:5px 12px;font-size:10px;color:var(--t3);font-weight:600;
        white-space:nowrap;border-right:1px solid var(--b1);flex-shrink:0">
        🖨️ Imprimir:
      </div>
      ${tabs
        .map((t) => {
          const dot = t.color
            ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;
              background:${t.color};margin-right:4px;flex-shrink:0"></span>`
            : "";
          const cnt =
            t.segIdx !== null
              ? ` <span style="font-size:9px;opacity:.65">${t.done}/${t.total}</span>`
              : ` <span style="font-size:9px;opacity:.65">${route.totalStops}</span>`;
          const segArg = t.segIdx === null ? "null" : t.segIdx;
          return `<div onclick="_doPrintRoute(routes.find(r=>r.id==='${routeId}'), ${segArg})"
          style="display:flex;align-items:center;padding:7px 12px;cursor:pointer;
            font-size:11px;font-weight:500;color:var(--t2);white-space:nowrap;
            border-right:1px solid var(--b1);gap:2px;transition:background .12s;
            font-family:Inter,sans-serif"
          onmouseenter="this.style.background='var(--s3)'"
          onmouseleave="this.style.background=''">
          ${dot}${t.label}${cnt}
        </div>`;
        })
        .join("")}`;
  }
}

function closeRouteDetail() {
  document.getElementById("route-detail-overlay")?.classList.remove("open");
  renderRoutesList(); // refresh progress bars
}

// ── Cycle stop status on click: pending→visited→no_answer→not_home→pending
function cycleStopStatus(routeId, segIdx, morada, el) {
  const route = routes.find((r) => r.id === routeId);
  if (!route) return;
  const stop = route.segments[segIdx]?.stops.find((s) => s.morada === morada);
  if (!stop) return;
  const cycle = ["pending", "visited", "no_answer", "not_home"];
  stop.status = cycle[(cycle.indexOf(stop.status) + 1) % cycle.length];

  // Update icon and colour in place
  const icon = el.querySelector("span:first-child");
  const label = el.querySelector("div > div:first-child");
  const stIcon = {
    pending: "⬜",
    visited: "✅",
    no_answer: "❓",
    not_home: "🔒",
  }[stop.status];
  const stColor = {
    pending: "var(--t3)",
    visited: "var(--green)",
    no_answer: "var(--amber)",
    not_home: "var(--red)",
  }[stop.status];
  if (icon) icon.textContent = stIcon;
  if (label) label.style.color = stColor;

  // Check if route is fully completed
  const allDone = route.segments.every((s) =>
    s.stops.every((st) => st.status !== "pending"),
  );
  if (allDone && route.status !== "completed") {
    route.status = "completed";
    toast(`Rota "${route.name}" concluída! 🎉`, "ok");
  } else {
    route.status = "active";
  }
  autoSaveLocal();
}

// ── Preview route on map ──────────────────────────────────────
// ── Preview route on map — numbered pins + consultor filter panel ──
var _routePinMarkers = []; // individual numbered markers per stop

function previewRouteOnMap(routeId, filterSegIdx) {
  const route = routes.find((r) => r.id === routeId);
  if (!route) return;

  // Init layer group
  if (!_routeLayerGroup) {
    _routeLayerGroup = L.layerGroup().addTo(map);
  } else {
    _routeLayerGroup.clearLayers();
  }
  _routePinMarkers = [];

  const SEG_COLORS = [
    "#6c63ff",
    "#f59e0b",
    "#10b981",
    "#ef4444",
    "#3b82f6",
    "#ec4899",
  ];
  const bounds = [];

  route.segments.forEach((seg, si) => {
    // If a specific consultor tab is selected, skip others
    if (filterSegIdx !== undefined && si !== filterSegIdx) return;

    const col = SEG_COLORS[si % SEG_COLORS.length];
    const statusColor = {
      pending: col,
      visited: "#4ade80",
      no_answer: "#fbbf24",
      not_home: "#f87171",
    };

    // Draw polyline connecting all stops in order
    const lls = seg.stops.map((s) => [s.lat, s.lng]);
    if (lls.length >= 2) {
      L.polyline(lls, {
        color: col,
        weight: 2.5,
        opacity: 0.7,
        dashArray: "6 4",
      }).addTo(_routeLayerGroup);
    }

    // Numbered marker per stop
    seg.stops.forEach((st, stopIdx) => {
      const sc = statusColor[st.status] || col;
      const num = st.order + 1;
      const icon = L.divIcon({
        className: "",
        html: `<div style="
          width:22px;height:22px;border-radius:50%;
          background:${sc};border:2px solid rgba(255,255,255,0.85);
          display:flex;align-items:center;justify-content:center;
          font-size:9px;font-weight:800;color:#fff;
          font-family:Inter,sans-serif;
          box-shadow:0 2px 6px rgba(0,0,0,0.5);
          cursor:pointer;
        ">${num}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const stStatus =
        {
          pending: "⬜ Pendente",
          visited: "✅ Visitado",
          no_answer: "❓ Sem resposta",
          not_home: "🔒 Ausente",
        }[st.status] || "⬜ Pendente";
      const m = L.marker([st.lat, st.lng], { icon })
        .bindTooltip(
          `<b>#${num}</b> ${st.morada || "(sem morada)"}<br><small>${stStatus}</small>`,
          {
            direction: "top",
            offset: [0, -6],
          },
        )
        .addTo(_routeLayerGroup);
      _routePinMarkers.push(m);
      bounds.push([st.lat, st.lng]);
    });

    // Start label marker
    if (lls.length) {
      L.marker(lls[0], {
        icon: L.divIcon({
          className: "",
          html: `<div style="background:${col};color:#fff;font-size:9px;font-weight:700;
            padding:3px 7px;border-radius:10px;white-space:nowrap;
            box-shadow:0 2px 6px rgba(0,0,0,.5);font-family:Inter,sans-serif">
            ▶ ${seg.consultorName}</div>`,
          iconSize: null,
          iconAnchor: [0, 0],
        }),
      }).addTo(_routeLayerGroup);
    }
  });

  if (bounds.length) {
    map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50] });
  }
  _activeRouteId = routeId;
  switchView("map");

  // Show floating consultor filter panel on map
  _renderRouteMapPanel(route, filterSegIdx);

  const segLabel =
    filterSegIdx !== undefined
      ? route.segments[filterSegIdx]?.consultorName
      : "todos os consultores";
  toast(`A mostrar rota "${route.name}" — ${segLabel}.`, "inf");
}

// ── Floating panel on map to switch between consultores ───────
function _renderRouteMapPanel(route, activeSegIdx) {
  let panel = document.getElementById("route-map-panel");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "route-map-panel";
    panel.style.cssText = `
      position:absolute;bottom:28px;left:50%;transform:translateX(-50%);
      z-index:1000;background:var(--s2);border:1px solid var(--b2);
      border-radius:var(--r2);box-shadow:0 4px 24px rgba(0,0,0,.6);
      display:flex;align-items:center;gap:0;overflow:hidden;
      font-family:Inter,sans-serif;max-width:90vw;
    `;
    document.getElementById("map")?.appendChild(panel);
  }

  const SEG_COLORS = [
    "#6c63ff",
    "#f59e0b",
    "#10b981",
    "#ef4444",
    "#3b82f6",
    "#ec4899",
  ];
  const allDone = route.segments.reduce(
    (n, s) => n + s.stops.filter((st) => st.status !== "pending").length,
    0,
  );
  const allTotal = route.totalStops;
  const pct = allTotal ? Math.round((allDone / allTotal) * 100) : 0;

  const tabs = [
    { label: "Todos", idx: undefined },
    ...route.segments.map((seg, si) => ({
      label: seg.consultorName.split(" ")[0], // first name only
      idx: si,
      color: SEG_COLORS[si % SEG_COLORS.length],
      done: seg.stops.filter((s) => s.status !== "pending").length,
      total: seg.stops.length,
    })),
  ];

  panel.innerHTML =
    tabs
      .map((t) => {
        const isActive = t.idx === activeSegIdx;
        const dot = t.color
          ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${t.color};margin-right:4px"></span>`
          : "";
        const cnt =
          t.idx !== undefined
            ? ` <span style="font-size:9px;opacity:.7">${t.done}/${t.total}</span>`
            : ` <span style="font-size:9px;opacity:.7">${pct}%</span>`;
        return `<div onclick="previewRouteOnMap('${route.id}', ${t.idx === undefined ? "undefined" : t.idx})"
      style="padding:7px 13px;cursor:pointer;font-size:11px;font-weight:${isActive ? 700 : 500};
        color:${isActive ? "var(--t1)" : "var(--t3)"};
        background:${isActive ? "var(--s4)" : "transparent"};
        border-right:1px solid var(--b1);white-space:nowrap;
        display:flex;align-items:center;gap:2px;transition:background .12s"
      onmouseenter="this.style.background='var(--s3)'"
      onmouseleave="this.style.background='${isActive ? "var(--s4)" : "transparent"}'">
      ${dot}${t.label}${cnt}
    </div>`;
      })
      .join("") +
    `<div onclick="clearRoutePreview()"
    style="padding:7px 10px;cursor:pointer;color:var(--t3);font-size:13px;
      transition:color .12s" title="Fechar" onmouseenter="this.style.color='var(--t1)'"
      onmouseleave="this.style.color='var(--t3)'">×</div>`;
}

function clearRoutePreview() {
  if (_routeLayerGroup) _routeLayerGroup.clearLayers();
  _routePinMarkers = [];
  _activeRouteId = null;
  const panel = document.getElementById("route-map-panel");
  if (panel) panel.remove();
}

// ── Delete route ──────────────────────────────────────────────
function deleteRoute(routeId) {
  if (!confirm("Eliminar esta rota?")) return;
  routes = routes.filter((r) => r.id !== routeId);
  if (_activeRouteId === routeId) clearRoutePreview();
  autoSaveLocal();
  renderRoutesList();
  toast("Rota eliminada.", "inf");
}

// ── Print route — delegates to _doPrintRoute via the print bar ──
// Called from the routes list card (🖨️ button outside the detail modal)
function printRoute(routeId) {
  const route = routes.find((r) => r.id === routeId);
  if (!route) return;
  if (route.segments.length <= 1) {
    // Single consultor — print directly, no selection needed
    _doPrintRoute(route, null);
  } else {
    // Multiple consultores — open the detail modal so user can pick from the bar
    openRouteDetail(routeId);
    toast("Escolhe quem imprimir na barra de impressão acima.", "inf");
  }
}

function _doPrintRoute(route, segIdx) {
  const dateStr = new Date(route.createdAt).toLocaleDateString("pt-PT");
  const SEG_COLORS = [
    "#1a44cc",
    "#c47900",
    "#0d7a4e",
    "#cc1a1a",
    "#0d4ecc",
    "#9c1a6b",
  ];

  const segsToprint =
    segIdx !== null ? [route.segments[segIdx]] : route.segments;

  // Build HTML for each segment
  const segHTML = segsToprint
    .map((seg, rawSi) => {
      const si = segIdx !== null ? segIdx : rawSi;
      const col = SEG_COLORS[si % SEG_COLORS.length];

      // Group stops by street
      const byStreet = {};
      seg.stops.forEach((st) => {
        const s =
          st.street === "__sem_rua__" ? "(morada não identificada)" : st.street;
        if (!byStreet[s]) byStreet[s] = [];
        byStreet[s].push(st);
      });

      const streetRows = Object.entries(byStreet)
        .map(([street, stops]) => {
          const rows = stops
            .map(
              (st) =>
                `<tr>
          <td class="num">${st.order + 1}</td>
          <td>${st.morada || "—"}</td>
          <td class="estado">
            <span class="badge">${{ pending: "Pendente", visited: "Visitado", no_answer: "Sem resp.", not_home: "Ausente" }[st.status] || "Pendente"}</span>
          </td>
          <td class="notas"></td>
        </tr>`,
            )
            .join("");
          return `<tr class="street-hdr"><td colspan="4">${street}</td></tr>${rows}`;
        })
        .join("");

      const segDist =
        seg.stops.length > 1
          ? seg.stops.reduce(
              (n, s, i) => (i === 0 ? n : n + _routeDist(seg.stops[i - 1], s)),
              0,
            )
          : 0;

      // Build the static map URL (OpenStreetMap via Leaflet in iframe) + waypoints
      const latlngs = seg.stops.map((st) => [st.lat, st.lng]);
      const markersJson = JSON.stringify(
        seg.stops.map((st) => ({
          lat: st.lat,
          lng: st.lng,
          num: st.order + 1,
          status: st.status,
        })),
      );
      const routeJson = JSON.stringify(latlngs);
      const mapId = `seg-map-${si}`;

      // Turn-by-turn: detect direction changes
      const turns = _computeTurns(seg.stops);
      const turnsHTML = turns.length
        ? `
      <div class="turns-section">
        <div class="turns-title">Pontos de referência da rota</div>
        <div class="turns-grid">
          ${turns
            .map(
              (t) => `
            <div class="turn-tile">
              <div class="turn-map" id="tm-${t.stopIdx}-${si}"></div>
              <div class="turn-label">#${t.stop.order + 1} — ${t.stop.morada.substring(0, 35)}${t.stop.morada.length > 35 ? "…" : ""}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>`
        : "";

      return `
      <div class="seg-page">
        <div class="seg-header" style="background:${col}">
          <div class="seg-name">👤 ${seg.consultorName}</div>
          <div class="seg-stats">${seg.stops.length} imóveis · ≈${(segDist / 1000).toFixed(1)} km · ≈${Math.round(segDist / 80)} min</div>
        </div>

        <div id="${mapId}" class="seg-map"></div>

        ${turnsHTML}

        <table>
          <thead>
            <tr><th class="num">#</th><th>Morada</th><th class="estado">Estado</th><th class="notas">Notas</th></tr>
          </thead>
          <tbody>${streetRows}</tbody>
        </table>
      </div>`;
    })
    .join("");

  // Build consolidated map init data — all segments
  const overviewMapData = segsToprint.map((seg, rawSi) => {
    const si = segIdx !== null ? segIdx : rawSi;
    const col = SEG_COLORS[si % SEG_COLORS.length];
    const latlngs = seg.stops.map((st) => [st.lat, st.lng]);
    const markers = seg.stops.map((st) => ({
      lat: st.lat,
      lng: st.lng,
      num: st.order + 1,
      status: st.status,
    }));
    return { mapId: `seg-map-${si}`, col, latlngs, markers };
  });

  // Build turn mini-maps script (runs after page load)
  const allTurnScripts = segsToprint
    .map((seg, rawSi) => {
      const si = segIdx !== null ? segIdx : rawSi;
      const col = SEG_COLORS[si % SEG_COLORS.length];
      const turns = _computeTurns(seg.stops);
      return turns
        .map(
          (t) => `
      (function(){
        var el = document.getElementById('tm-${t.stopIdx}-${si}');
        if(!el) return;
        var m = L.map(el,{zoomControl:false,attributionControl:false,dragging:false,scrollWheelZoom:false});
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          {subdomains:'abc',maxZoom:19}).addTo(m);
        m.setView([${t.stop.lat},${t.stop.lng}],17);
        // Draw route segment around this turn
        var pts = ${JSON.stringify(seg.stops.slice(Math.max(0, t.stopIdx - 2), t.stopIdx + 3).map((s) => [s.lat, s.lng]))};
        if(pts.length>=2) L.polyline(pts,{color:'${col}',weight:3,opacity:.9}).addTo(m);
        L.marker([${t.stop.lat},${t.stop.lng}],{icon:L.divIcon({
          className:'',
          html:'<div style="width:18px;height:18px;border-radius:50%;background:${col};border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:800;color:#fff;">${t.stop.order + 1}</div>',
          iconSize:[18,18],iconAnchor:[9,9]
        })}).addTo(m);
      })();`,
        )
        .join("\n");
    })
    .join("\n");

  const html = `<!DOCTYPE html><html><head>
    <meta charset="UTF-8">
    <title>${route.name}</title>
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: Arial, sans-serif; font-size: 11px; color: #222; background: #fff; }
      .print-header { padding: 12px 16px; border-bottom: 2px solid #1a1a2e; margin-bottom: 0; }
      .print-header h2 { font-size: 15px; margin-bottom: 3px; }
      .print-header p { font-size: 10px; color: #666; }
      .seg-page { page-break-before: always; padding: 0; }
      .seg-page:first-child { page-break-before: auto; }
      .seg-header { color: #fff; padding: 8px 14px; display: flex; justify-content: space-between; align-items: center; }
      .seg-name { font-weight: 700; font-size: 13px; }
      .seg-stats { font-size: 10px; opacity: .85; }
      .seg-map { width: 100%; height: 280px; border-bottom: 1px solid #ddd; }
      table { width: 100%; border-collapse: collapse; margin-top: 0; }
      th, td { border: 1px solid #ddd; padding: 3px 5px; }
      th { background: #f0f0f0; font-size: 10px; text-align: left; }
      td.num { width: 26px; text-align: center; color: #888; font-size: 10px; }
      td.estado { width: 72px; text-align: center; }
      td.notas { width: 110px; }
      .badge { border: 1px solid #ccc; border-radius: 3px; padding: 1px 5px; font-size: 9px; }
      .street-hdr td { background: #f0f0f0; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; padding: 3px 6px; }
      .turns-section { padding: 8px 12px; border-bottom: 1px solid #eee; }
      .turns-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #555; margin-bottom: 6px; }
      .turns-grid { display: flex; flex-wrap: wrap; gap: 8px; }
      .turn-tile { width: 120px; }
      .turn-map { width: 120px; height: 90px; border: 1px solid #ddd; border-radius: 3px; background: #eee; }
      .turn-label { font-size: 8px; color: #555; margin-top: 2px; line-height: 1.3; }
      .no-print { display: block; }
      .actions { padding: 10px 16px; display: flex; gap: 10px; border-bottom: 1px solid #eee; }
      .btn-print { padding: 7px 16px; background: #1a1a2e; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; }
      @media print {
      .seg-page { page-break-before: always; }
      
      body { font-size: 10px; }
      .seg-map {
        width: 700px !important;
        max-width: 100% !important;
        height: 260px !important;
        overflow: hidden !important;
      }
      .print-header,
      .actions,
      .no-print {
        display: none !important;
        position: absolute !important;
        height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
      }
      .leaflet-container { background: #f2efe9 !important; }
}
    </style>
  </head><body>
    <div class="print-header no-print">
      <h2>${route.name}</h2>
      <p>Zona: ${route.zoneName} · Criada: ${dateStr} · ${route.totalStops} imóveis · ≈${(route.totalDistM / 1000).toFixed(1)} km total</p>
    </div>
    <div class="actions no-print">
      <button class="btn-print" id="btn-imprimir" onclick="printWhenReady()">🖨️ Imprimir</button>
      <a href="${_buildGoogleMapsUrl(segsToprint[0])}" target="_blank"
        style="padding:7px 16px;background:#4285f4;color:#fff;border-radius:4px;text-decoration:none;font-size:12px">
        🗺️ Abrir no Google Maps
      </a>
    </div>
    ${segHTML}
    <div class="no-print" style="padding:8px 16px;font-size:9px;color:#999;border-top:1px solid #eee;margin-top:8px">
      APJ · MIPA RAM v0.55 · Impresso em ${new Date().toLocaleString("pt-PT")}
    </div>
    <script>
    // ── Overview maps: init after DOM is ready, fitBounds after tiles load ──
var _overviewMaps = {};

function _initOverviewMap(cfg) {
  var el = document.getElementById(cfg.mapId);
  if (!el) return;
  var m = L.map(el, { zoomControl: false, attributionControl: false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    { subdomains: 'abc', maxZoom: 19 }).addTo(m);
  var pts = cfg.latlngs;
  var sc = { pending: cfg.col, visited: '#16a34a', no_answer: '#d97706', not_home: '#dc2626' };
  if (pts.length >= 2)
    L.polyline(pts, { color: cfg.col, weight: 3.5, opacity: .85, dashArray: '7 5' }).addTo(m);
  cfg.markers.forEach(function(mk) {
    var c = sc[mk.status] || cfg.col;
    L.marker([mk.lat, mk.lng], { icon: L.divIcon({
      className: '',
      html: '<div style="width:20px;height:20px;border-radius:50%;background:' + c +
            ';border:2px solid #fff;display:flex;align-items:center;justify-content:center;' +
            'font-size:8px;font-weight:800;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">' +
            mk.num + '</div>',
      iconSize: [20, 20], iconAnchor: [10, 10]
    })}).addTo(m);
  });
  function doFit() {
    if (pts.length) {
      try {
        m.invalidateSize();
        m.fitBounds(L.latLngBounds(pts), { padding: [30, 30] });
      } catch(e) {}
    }
  }
  setTimeout(doFit, 80);
  m.once('tileload', function() { setTimeout(doFit, 200); });
  _overviewMaps[cfg.mapId] = { map: m, pts: pts, doFit: doFit };
}

// ── Impressão controlada: redimensiona para dimensões reais de impressão,
//    espera tiles, só depois chama window.print() ──────────────────────────
function printWhenReady() {
  var PRINT_W = 700, PRINT_H = 260;
  var maps = Object.values(_overviewMaps);
  var btn = document.getElementById('btn-imprimir');
  if (btn) { btn.textContent = '⏳ A preparar...'; btn.disabled = true; }

 // ── Esconde elementos no-print ANTES de qualquer cálculo de layout ──
var hiddenEls = document.querySelectorAll('.no-print, .actions, .print-header');
hiddenEls.forEach(function(el) {
  el.style.cssText = 'display:none!important;height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;';
});

// ── FIX: força o primeiro seg-page a não ter page-break (o :first-child do CSS falha) ──
var firstSeg = document.querySelector('.seg-page');
if (firstSeg) {
  firstSeg.style.pageBreakBefore = 'auto';
  firstSeg.style.breakBefore = 'auto';
}

  maps.forEach(function(e) {
    var c = e.map.getContainer();
    c.style.width  = PRINT_W + 'px';
    c.style.height = PRINT_H + 'px';
    e.map.invalidateSize();
    e.map.fitBounds(L.latLngBounds(e.pts), { padding: [20, 20] });
  });

  if (!maps.length) { window.print(); return; }

  var loaded = 0, total = maps.length, fired = false;
  function go() {
    if (fired) return; fired = true;
    setTimeout(function() {
      window.print();
      // ── Restaura depois de imprimir ──
      hiddenEls.forEach(function(el) { el.style.cssText = ''; });
      if (btn) { btn.textContent = '🖨 Imprimir'; btn.disabled = false; }
    }, 100);
  }
  maps.forEach(function(e) {
    e.map.once('load', function() { if (++loaded >= total) go(); });
  });
  setTimeout(go, 2000);
}

// Também restaura se o utilizador fechar o diálogo de impressão
window.addEventListener('afterprint', function() {
  document.querySelectorAll('.no-print, .actions, .print-header').forEach(function(el) {
    el.style.cssText = '';
  });
});

// ── Turn mini-maps ──────────────────────────────────────────────────────────
function _initTurnMaps() {
  ${allTurnScripts}
}

// ── Main init ───────────────────────────────────────────────────────────────
window.addEventListener('load', function() {
  var overviewData = ${JSON.stringify(overviewMapData)};
  overviewData.forEach(_initOverviewMap);
  setTimeout(_initTurnMaps, 600);
});

// ── Fallback para Ctrl+P nativo do browser ──────────────────────────────────
window.addEventListener('beforeprint', function() {
  Object.values(_overviewMaps).forEach(function(entry) { entry.doFit(); });
});
if (window.matchMedia) {
  window.matchMedia('print').addEventListener('change', function(mq) {
    if (mq.matches) { Object.values(_overviewMaps).forEach(function(e) { e.doFit(); }); }
  });
}
    <\/script>
  </body></html>`;

  const w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

// ── Compute "turn" stops — stops where direction changes significantly
function _computeTurns(stops) {
  if (stops.length < 3)
    return stops
      .slice(0, Math.min(stops.length, 4))
      .map((s, i) => ({ stop: s, stopIdx: i }));
  const turns = [];
  // Always include first stop
  turns.push({ stop: stops[0], stopIdx: 0 });

  for (let i = 1; i < stops.length - 1; i++) {
    const prev = stops[i - 1],
      curr = stops[i],
      next = stops[i + 1];
    // Bearing change
    const b1 = _bearing(prev, curr);
    const b2 = _bearing(curr, next);
    let diff = Math.abs(b2 - b1);
    if (diff > 180) diff = 360 - diff;
    // Street change is always a turn point
    const streetChange = curr.street !== prev.street;
    if (diff > 35 || streetChange) {
      // Don't add if too close to previous turn (< 50m)
      const lastTurn = turns[turns.length - 1];
      if (_routeDist(lastTurn.stop, curr) > 50) {
        turns.push({ stop: curr, stopIdx: i });
      }
    }
  }
  // Always include last stop
  turns.push({ stop: stops[stops.length - 1], stopIdx: stops.length - 1 });
  // Limit to 12 most significant turns
  return turns.slice(0, 12);
}

function _bearing(a, b) {
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// ── Build Google Maps URL for a segment (up to 10 waypoints) ─
function _buildGoogleMapsUrl(seg) {
  if (!seg || !seg.stops.length) return "https://maps.google.com";
  // Google Maps accepts max ~10 waypoints in URL
  const stops = seg.stops;
  const step = Math.max(1, Math.floor(stops.length / 8));
  const waypoints = [];
  for (let i = step; i < stops.length - 1; i += step) {
    waypoints.push(`${stops[i].lat},${stops[i].lng}`);
  }
  const origin = `${stops[0].lat},${stops[0].lng}`;
  const dest = `${stops[stops.length - 1].lat},${stops[stops.length - 1].lng}`;
  const wp = waypoints.slice(0, 8).join("|");
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${wp ? `&waypoints=${wp}` : ""}&travelmode=walking`;
}

// ═══════════════════════════════════════════════════════════════
// SCE IMPORT MODULE
// Integração com o APJ SCE Scraper
//
// Fluxo:
//  1. Utilizador abre painel SCE → escolhe freguesia(s) e datas
//  2. Clica "Gerar configuração" → download de mipa_config.json
//     (o scraper lê este ficheiro e já sabe o que pesquisar)
//  3. Corre o scraper → gera Excel na pasta /data/
//  4. Volta ao MIPA → "Importar Excel SCE" → filtra por data
//     de corte, verifica duplicados, geolocaliza
//  5. Log de importação guardado na sessão
// ═══════════════════════════════════════════════════════════════

// ── Open/close SCE import panel ───────────────────────────────
function openSCEImportPanel() {
  const ov = document.getElementById("sce-import-overlay");
  if (!ov) return;
  _renderSCEFregList();
  _renderSCEImportLog();
  ov.classList.add("open");
}

function closeSCEImportPanel() {
  document.getElementById("sce-import-overlay")?.classList.remove("open");
}

// ── Build the freguesia checklist ─────────────────────────────
function _renderSCEFregList() {
  const box = document.getElementById("sce-freg-list");
  if (!box) return;

  // Use loaded freg_data if available, else fall back to FREGUESIAS_RAM names
  const source = freg_data.length
    ? freg_data.map((f) => f.nome)
    : typeof FREGUESIAS_RAM !== "undefined"
      ? FREGUESIAS_RAM.map((f) => f.nome)
      : [];

  if (!source.length) {
    box.innerHTML =
      '<div style="font-size:11px;color:var(--t3);padding:8px">Nenhuma freguesia disponível.</div>';
    return;
  }

  // Group by first letter for readability
  const sorted = [...source].sort();
  box.innerHTML = sorted
    .map((nome) => {
      const count = allData.filter(
        (d) => (d.freg || "").toUpperCase() === nome.toUpperCase(),
      ).length;
      return `<label style="display:flex;align-items:center;gap:7px;padding:3px 6px;
      cursor:pointer;border-radius:4px;transition:background .1s;font-size:11px"
      onmouseenter="this.style.background='var(--s3)'"
      onmouseleave="this.style.background=''">
      <input type="checkbox" value="${nome}" style="accent-color:var(--ind);flex-shrink:0">
      <span style="flex:1">${nome}</span>
      ${count ? `<span style="font-size:9px;color:var(--t3);font-family:'JetBrains Mono',monospace">${count}</span>` : ""}
    </label>`;
    })
    .join("");
}

// ── Get selected freguesias ───────────────────────────────────
function _getSCESelectedFregs() {
  return Array.from(
    document.querySelectorAll("#sce-freg-list input[type=checkbox]:checked"),
  ).map((cb) => cb.value);
}

// ── Select / deselect all freguesias ─────────────────────────
function sceSelectAllFregs(val) {
  document
    .querySelectorAll("#sce-freg-list input[type=checkbox]")
    .forEach((cb) => (cb.checked = val));
}

// ── Generate mipa_config.json for the scraper ─────────────────
function generateScraperConfig() {
  const fregs = _getSCESelectedFregs();
  if (!fregs.length) {
    toast("Selecciona pelo menos uma freguesia.", "err");
    return;
  }

  const dateFrom = document.getElementById("sce-date-from")?.value || "";
  const dateTo = document.getElementById("sce-date-to")?.value || "";
  const concelho =
    document.getElementById("sce-concelho")?.value.trim() || "Funchal";

  // Determine last import date for this set of parishes
  const relevantLogs = sceImportLog.filter(
    (l) => l.freguesias && fregs.some((f) => l.freguesias.includes(f)),
  );
  const lastImport = relevantLogs.length
    ? relevantLogs.sort(
        (a, b) => new Date(b.importedAt) - new Date(a.importedAt),
      )[0].importedAt
    : null;

  const config = {
    _info: "Gerado pelo APJ MIPA — não editar manualmente",
    _generated: new Date().toISOString(),
    _version: "1.0",
    scraper: {
      concelho,
      freguesias: fregs,
      dataEmissaoDesde:
        dateFrom || (lastImport ? lastImport.substring(0, 10) : ""),
      dataEmissaoAte: dateTo || "",
      outputFolder: "data",
      outputPrefix: "SCE_MIPA",
    },
    mipa: {
      lastImportDates: Object.fromEntries(
        fregs.map((f) => {
          const fl = sceImportLog
            .filter((l) => l.freguesias && l.freguesias.includes(f))
            .sort((a, b) => new Date(b.importedAt) - new Date(a.importedAt));
          return [f, fl.length ? fl[0].importedAt.substring(0, 10) : null];
        }),
      ),
    },
  };

  const blob = new Blob([JSON.stringify(config, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mipa_config.json";
  a.click();
  URL.revokeObjectURL(a.href);

  toast(
    `Configuração gerada para ${fregs.length} freguesia(s). Coloca o ficheiro na pasta do scraper.`,
    "ok",
  );
}

// ── Import SCE Excel with date filter + dup check + log ───────
function importSCEExcel(e) {
  const f = e.target.files[0];
  if (!f) return;
  e.target.value = "";

  const dateFrom = document.getElementById("sce-date-from")?.value || "";
  const dateTo = document.getElementById("sce-date-to")?.value || "";
  const selFregs = _getSCESelectedFregs(); // for log context

  readXlsx(f, (rows) => {
    let filtered = rows;
    let skippedDate = 0;

    // Apply date filter if set
    if (dateFrom || dateTo) {
      filtered = rows.filter((r) => {
        const em = (r["Data de Emissão"] || "").replace(/\//g, "-");
        if (!em || em === "N/D") return true; // keep if no date
        if (dateFrom && em < dateFrom) {
          skippedDate++;
          return false;
        }
        if (dateTo && em > dateTo) {
          skippedDate++;
          return false;
        }
        return true;
      });
    }

    if (!filtered.length) {
      toast(
        "Nenhum certificado dentro do intervalo de datas seleccionado.",
        "inf",
      );
      return;
    }

    // Map to MIPA format (same as regular Excel import)
    const newRows = filtered.map((r, i) => ({
      idx: allData.length + i,
      cert: r["Nº Certificado"] || "",
      classe: r["Classe Energética"] || "N/D",
      tipo: r["Tipo de Documento"] || "",
      morada: r["Morada / Localização"] || "",
      local: r["Localidade"] || "",
      freg: r["Freguesia"] || "",
      conc: r["Concelho"] || "",
      emissao: r["Data de Emissão"] || "",
      validade: r["Data de Validade"] || "",
      perito: r["Nº Perito Qualificado"] || "",
      conserv: r["Conservatória"] || "",
      sobN: r["Sob o Nº"] || "",
      artM: r["Art. Matricial"] || "",
      frac: r["Fracção Autónoma"] || "",
      estado: r["Estado"] || "",
      proprietario: "",
      contacto: "",
      contactado: "",
      dataContacto: "",
      interesse: "",
      comentarios: "",
      consultor: "",
      pipeline: "prospecto",
      history: [],
      ficheiros: [],
      lat: null,
      lng: null,
      ok: false,
      fail: false,
      manual: false,
    }));

    // Get unique freguesias in this import for the log
    const fregsInFile = [
      ...new Set(newRows.map((r) => r.freg).filter(Boolean)),
    ];

    // Run through dup check (existing mechanism)
    // Wrap importWithDupCheck to capture result for log
    const beforeCount = allData.length;
    _pendingSCEImport = {
      filename: f.name,
      total: filtered.length,
      skippedDate,
      dateFrom,
      dateTo,
      freguesias: selFregs.length ? selFregs : fregsInFile,
    };
    importWithDupCheck(newRows);
  });
}

// Pending SCE import metadata (set before importWithDupCheck runs)
var _pendingSCEImport = null;

// Patch onDataLoaded to capture SCE import log entry
const _origOnDataLoaded_sce = onDataLoaded;
onDataLoaded = function () {
  _origOnDataLoaded_sce();
  if (_pendingSCEImport) {
    const entry = {
      ..._pendingSCEImport,
      importedAt: new Date().toISOString(),
      imported: allData.length - (_pendingSCEImport._beforeCount || 0),
      totalAfter: allData.length,
    };
    // Capture the actual number added
    entry.imported =
      allData.length -
      (_pendingSCEImport._beforeCount ||
        allData.length - _pendingSCEImport.total);
    sceImportLog.unshift(entry); // most recent first
    if (sceImportLog.length > 50) sceImportLog = sceImportLog.slice(0, 50);
    _pendingSCEImport = null;
    _renderSCEImportLog();
    autoSaveLocal();
  }
};

// ── Render import log ─────────────────────────────────────────
function _renderSCEImportLog() {
  const box = document.getElementById("sce-import-log");
  if (!box) return;

  // Update KPIs
  const countEl = document.getElementById("sce-log-count");
  const totalEl = document.getElementById("sce-log-total");
  if (countEl) countEl.textContent = sceImportLog.length;
  if (totalEl)
    totalEl.textContent = sceImportLog.reduce((n, e) => n + (e.total || 0), 0);

  if (!sceImportLog.length) {
    box.innerHTML =
      '<div style="font-size:11px;color:var(--t3);text-align:center;padding:16px 0">Sem importações registadas.</div>';
    return;
  }

  box.innerHTML = sceImportLog
    .map((entry, i) => {
      const date = new Date(entry.importedAt).toLocaleString("pt-PT");
      const fregs = (entry.freguesias || []).join(", ") || "—";
      const dateRange =
        entry.dateFrom || entry.dateTo
          ? ` · ${entry.dateFrom || "…"} → ${entry.dateTo || "hoje"}`
          : "";
      return `<div style="padding:8px 10px;border-bottom:1px solid var(--b1);
      ${i === 0 ? "background:var(--ind-b);border-left:3px solid var(--ind)" : ""}">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:3px">
        <div style="font-size:11px;font-weight:600;color:var(--t1);flex:1">${entry.filename || "Excel SCE"}</div>
        <div style="font-size:9px;font-family:'JetBrains Mono',monospace;color:var(--green)">+${entry.total || "?"}</div>
        <button onclick="sceImportLog.splice(${i},1);_renderSCEImportLog();autoSaveLocal()"
          style="background:none;border:none;color:var(--t3);cursor:pointer;font-size:13px;padding:0 2px"
          title="Remover do log">×</button>
      </div>
      <div style="font-size:9px;color:var(--t3);font-family:'JetBrains Mono',monospace">
        ${date}${dateRange}
      </div>
      <div style="font-size:9px;color:var(--t3);margin-top:2px;white-space:nowrap;
        overflow:hidden;text-overflow:ellipsis" title="${fregs}">
        📍 ${fregs}
      </div>
      ${entry.skippedDate ? `<div style="font-size:9px;color:var(--amber)">⏩ ${entry.skippedDate} fora do intervalo de datas</div>` : ""}
    </div>`;
    })
    .join("");
}

// ── Quick date helpers ────────────────────────────────────────
function sceSetDateToday() {
  const today = new Date().toISOString().substring(0, 10);
  const el = document.getElementById("sce-date-from");
  if (el) el.value = today;
}

function sceSetDateLastImport() {
  const fregs = _getSCESelectedFregs();
  if (!fregs.length || !sceImportLog.length) {
    toast(
      "Selecciona uma freguesia para preencher a data da última importação.",
      "inf",
    );
    return;
  }
  const relevant = sceImportLog
    .filter((l) => l.freguesias && fregs.some((f) => l.freguesias.includes(f)))
    .sort((a, b) => new Date(b.importedAt) - new Date(a.importedAt));
  if (!relevant.length) {
    toast(
      "Sem importações anteriores para as freguesias seleccionadas.",
      "inf",
    );
    return;
  }
  const lastDate = relevant[0].importedAt.substring(0, 10);
  const el = document.getElementById("sce-date-from");
  if (el) {
    el.value = lastDate;
    toast(`Data preenchida: ${lastDate}`, "ok");
  }
}
