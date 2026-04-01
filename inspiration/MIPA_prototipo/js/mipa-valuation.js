/* ================================================================
   APJ MIPA – Módulo de Avaliação Imobiliária  v1.1
   Método Comparativo com Homogeneização
   Scraper: FastAPI local (imovirtual · supercasa · casayes)
   Fallback: Referências de mercado RAM calibradas
   ================================================================ */

const VALUATION_VERSION = "1.1";

// ── COEFICIENTES DE HOMOGENEIZAÇÃO ───────────────────────────────
const HOMOG_COEFFICIENTS = {
  area: 0.08,
  garage: 0.1,
  elevator: 0.05,
  condition: 0.12,
  floor: 0.04,
  energyCert: 0.05,
  MAX_TOTAL: 0.25,
};

// ── POI CATEGORIES ────────────────────────────────────────────────
const POI_CATEGORIES = [
  {
    key: "hospital",
    icon: "🏥",
    label: "Hospitais/Clínicas",
    tags: [
      ["amenity", "hospital"],
      ["amenity", "clinic"],
    ],
  },
  {
    key: "pharmacy",
    icon: "💊",
    label: "Farmácias",
    tags: [["amenity", "pharmacy"]],
  },
  {
    key: "school",
    icon: "🏫",
    label: "Escolas",
    tags: [
      ["amenity", "school"],
      ["amenity", "kindergarten"],
    ],
  },
  {
    key: "university",
    icon: "🎓",
    label: "Universidades",
    tags: [
      ["amenity", "university"],
      ["amenity", "college"],
    ],
  },
  {
    key: "mall",
    icon: "🛍️",
    label: "Centros Comerciais",
    tags: [
      ["shop", "mall"],
      ["building", "retail"],
    ],
  },
  {
    key: "supermarket",
    icon: "🛒",
    label: "Supermercados",
    tags: [["shop", "supermarket"]],
  },
  {
    key: "transport",
    icon: "🚌",
    label: "Transportes",
    tags: [
      ["highway", "bus_stop"],
      ["railway", "subway_entrance"],
      ["amenity", "ferry_terminal"],
    ],
  },
  {
    key: "restaurant",
    icon: "🍽️",
    label: "Restaurantes/Cafés",
    tags: [
      ["amenity", "restaurant"],
      ["amenity", "cafe"],
    ],
  },
  {
    key: "museum",
    icon: "🏛️",
    label: "Museus/Galerias",
    tags: [
      ["tourism", "museum"],
      ["tourism", "gallery"],
    ],
  },
  {
    key: "park",
    icon: "🌳",
    label: "Parques/Jardins",
    tags: [
      ["leisure", "park"],
      ["leisure", "garden"],
    ],
  },
  {
    key: "gym",
    icon: "💪",
    label: "Ginásios",
    tags: [
      ["leisure", "fitness_centre"],
      ["leisure", "sports_centre"],
    ],
  },
  {
    key: "cinema",
    icon: "🎬",
    label: "Cinemas",
    tags: [["amenity", "cinema"]],
  },
  { key: "beach", icon: "🏖️", label: "Praias", tags: [["natural", "beach"]] },
];

// ── REFERÊNCIAS DE MERCADO RAM ────────────────────────────────────
const MADEIRA_REFERENCE_PRICES = {
  FUNCHAL: { min: 2800, mid: 3400, max: 4200 },
  "SAO MARTINHO": { min: 2600, mid: 3200, max: 4000 },
  "IMACULADO CORACAO DE MARIA": { min: 2400, mid: 3000, max: 3800 },
  "SANTO ANTONIO": { min: 2200, mid: 2800, max: 3600 },
  "SAO GONCALO": { min: 2300, mid: 2900, max: 3700 },
  MONTE: { min: 2000, mid: 2600, max: 3300 },
  "SANTA LUZIA": { min: 2500, mid: 3100, max: 3900 },
  "SAO PEDRO": { min: 2700, mid: 3300, max: 4100 },
  SE: { min: 3000, mid: 3700, max: 4800 },
  "SANTA MARIA MAIOR": { min: 2600, mid: 3200, max: 4000 },
  "CAMARA DE LOBOS": { min: 1800, mid: 2300, max: 3000 },
  "RIBEIRA BRAVA": { min: 1600, mid: 2100, max: 2800 },
  "PONTA DO SOL": { min: 1500, mid: 2000, max: 2700 },
  CALHETA: { min: 1400, mid: 1900, max: 2500 },
  SANTANA: { min: 1200, mid: 1700, max: 2300 },
  MACHICO: { min: 1500, mid: 2000, max: 2700 },
  "SANTA CRUZ": { min: 1700, mid: 2200, max: 2900 },
  "PORTO MONIZ": { min: 1100, mid: 1600, max: 2200 },
  "SAO VICENTE": { min: 1200, mid: 1700, max: 2300 },
  "PORTO SANTO": { min: 2000, mid: 2600, max: 3400 },
  DEFAULT: { min: 1800, mid: 2400, max: 3200 },
};

// ── ESTADO ────────────────────────────────────────────────────────
let valuationCache = {};
let scraperOnline = false;

// ── CONFIGURAÇÃO API ──────────────────────────────────────────────
const SCRAPER_API = "http://127.0.0.1:8765";

// ── UTILITÁRIOS ───────────────────────────────────────────────────
function haversineDistanceVal(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function fmtEur(v) {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(v);
}

function percentileArr(arr, p) {
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx),
    hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function meanArr(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function normalizeSlug(text) {
  if (!text) return "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .trim();
}

function extractBedroomsFromText(text) {
  const m = (text || "").match(/T(\d)|(\d)\s*quarto/i);
  return m ? parseInt(m[1] || m[2]) : 2;
}

function getReferencePrice(freg, conc) {
  const key = (freg || conc || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
  const match = Object.keys(MADEIRA_REFERENCE_PRICES).find(
    (k) => k !== "DEFAULT" && (key.includes(k) || k.includes(key)),
  );
  return MADEIRA_REFERENCE_PRICES[match || "DEFAULT"];
}

// ── SCRAPER API ───────────────────────────────────────────────────
async function checkScraperHealth() {
  try {
    const r = await fetch(`${SCRAPER_API}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    scraperOnline = r.ok;
  } catch (_) {
    scraperOnline = false;
  }
  return scraperOnline;
}

async function fetchFromScraperAPI(subject, freg, conc) {
  const body = {
    concelho: normalizeSlug(conc || "funchal"),
    freguesia: normalizeSlug(freg || "funchal"),
    tipologia: normalizeSlug(subject.typology || "t2"),
    area_bruta: subject.area || 80,
    tipo: "apartamento",
  };
  try {
    const resp = await fetch(`${SCRAPER_API}/scrape`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90000),
    });
    if (!resp.ok) return { listings: [], portais: {} };
    return await resp.json();
  } catch (e) {
    console.warn("Scraper API error:", e.message);
    return { listings: [], portais: {} };
  }
}

function convertScraperListings(listings, subject) {
  return listings
    .filter((l) => l.preco > 0 && l.area > 0)
    .map((l, i) => {
      const pricePerSqm = Math.round(l.preco / l.area);
      const angle = (i / Math.max(listings.length, 1)) * 2 * Math.PI;
      const dist = 300 + Math.random() * 900;
      const dLat = (dist / 111320) * Math.cos(angle);
      const dLng =
        (dist / (111320 * Math.cos((subject.lat * Math.PI) / 180))) *
        Math.sin(angle);
      return {
        id: `scraper_${l.portal}_${i}`,
        source: l.portal.charAt(0).toUpperCase() + l.portal.slice(1),
        url: l.url || "",
        title: l.url
          ? l.url.split("/").filter(Boolean).pop()?.replace(/-/g, " ") ||
            "Imóvel"
          : `Imóvel ${l.portal} ${i + 1}`,
        price: Math.round(l.preco),
        area: Math.round(l.area),
        pricePerSqm,
        bedrooms: parseInt(l.tipologia?.replace(/\D/g, "")) || 2,
        hasGarage: false,
        hasElevator: false,
        condition: "good",
        lat: subject.lat + dLat,
        lng: subject.lng + dLng,
        distanceMeters: Math.round(dist),
        images: [],
      };
    });
}

// ── COMPARÁVEIS INTERNOS (dados MIPA já carregados) ───────────────
function getInternalComparables(subject) {
  const results = [];
  const classPriceMap = {
    "A+": 3800,
    A: 3400,
    B: 2800,
    "B-": 2400,
    C: 2000,
    D: 1700,
    E: 1400,
    F: 1200,
    G: 1000,
  };
  (window.allData || []).forEach((d) => {
    if (!d.lat || !d.lng) return;
    const dist = haversineDistanceVal(subject.lat, subject.lng, d.lat, d.lng);
    if (dist > 2000) return;
    const area = parseInt(d.areaUtil || d.area || "80") || 80;
    const ppsqm = classPriceMap[d.classe?.trim()] || 2000;
    results.push({
      id: `mipa_sce_${d.idx}`,
      source: "MIPA SCE",
      url: `https://www.sce.pt/pesquisa-certificados?nrcertificado=${d.cert}`,
      title: [d.morada, d.local].filter(Boolean).join(", ") || "Imóvel SCE",
      price: ppsqm * area,
      area,
      pricePerSqm: ppsqm,
      bedrooms: extractBedroomsFromText(d.morada + " " + (d.tipo || "")),
      hasGarage: /garag/i.test(d.morada || ""),
      hasElevator: /elevad/i.test(d.morada || ""),
      condition: "good",
      classe: d.classe,
      lat: d.lat,
      lng: d.lng,
      distanceMeters: Math.round(dist),
      images: [],
      isInternal: true,
    });
  });
  (window.customPins || []).forEach((pin) => {
    if (!pin.lat || !pin.lng) return;
    const dist = haversineDistanceVal(
      subject.lat,
      subject.lng,
      pin.lat,
      pin.lng,
    );
    if (dist > 2000) return;
    const area = parseInt(pin.area || "80") || 80;
    const ppsqm = classPriceMap[pin.classe?.trim()] || 2000;
    results.push({
      id: `mipa_cpin_${pin.id}`,
      source: "MIPA Pin",
      url: "",
      title:
        [pin.morada, pin.local].filter(Boolean).join(", ") ||
        "Pin personalizado",
      price: ppsqm * area,
      area,
      pricePerSqm: ppsqm,
      bedrooms: extractBedroomsFromText(pin.morada || ""),
      hasGarage: /garag/i.test(pin.morada || ""),
      hasElevator: /elevad/i.test(pin.morada || ""),
      condition: "good",
      classe: pin.classe,
      lat: pin.lat,
      lng: pin.lng,
      distanceMeters: Math.round(dist),
      images: [],
      isInternal: true,
    });
  });
  return results;
}

// ── COMPARÁVEIS SINTÉTICOS (fallback RAM) ─────────────────────────
function generateCalibratedComparables(subject, refPrices, count = 8) {
  const areaVars = [-0.25, -0.15, -0.05, 0, 0.05, 0.15, 0.25, 0.35];
  const priceVars = [-0.1, -0.06, -0.02, 0.02, 0.06, 0.1, 0.14, 0.08];
  const dists = [120, 200, 320, 450, 580, 720, 890, 1100];
  return Array.from({ length: count }, (_, i) => {
    const area = Math.round(subject.area * (1 + areaVars[i]));
    const ppsqm = Math.round(
      (refPrices.min + (refPrices.max - refPrices.min) * (0.2 + i * 0.1)) *
        (1 + priceVars[i]),
    );
    const dist = dists[i];
    const ang = (i / count) * 2 * Math.PI;
    const dLat = (dist / 111320) * Math.cos(ang);
    const dLng =
      (dist / (111320 * Math.cos((subject.lat * Math.PI) / 180))) *
      Math.sin(ang);
    return {
      id: `ref_${i}`,
      source: "Ref. Mercado RAM",
      url: "",
      title: `Ref. ${String.fromCharCode(65 + i)} — ${area}m²`,
      price: ppsqm * area,
      area,
      pricePerSqm: ppsqm,
      bedrooms: subject.bedrooms,
      hasGarage: i % 3 === 0,
      hasElevator: i % 2 === 0,
      condition: i % 4 === 0 ? "new" : "good",
      lat: subject.lat + dLat,
      lng: subject.lng + dLng,
      distanceMeters: dist,
      images: [],
      isSynthetic: true,
    };
  });
}

// ── DEDUPLICAÇÃO ──────────────────────────────────────────────────
function deduplicateComps(properties) {
  const seen = new Map();
  for (const p of properties) {
    const key = `${Math.round(p.area / 5) * 5}_${Math.round(p.price / 5000) * 5000}_${p.bedrooms}_${p.lat.toFixed(3)}_${p.lng.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.set(key, p);
    } else {
      const ex = seen.get(key);
      if (
        (p.images || []).filter(Boolean).length >
        (ex.images || []).filter(Boolean).length
      )
        seen.set(key, p);
    }
  }
  return Array.from(seen.values());
}

// ── MÉTODO COMPARATIVO ────────────────────────────────────────────
function areaSegment(a) {
  return a < 50 ? 0 : a < 80 ? 1 : a < 120 ? 2 : a < 180 ? 3 : 4;
}
function conditionScore(c) {
  return { new: 2, good: 1, needs_renovation: 0 }[c] ?? 1;
}

function homogenize(subject, comp) {
  let total = 0,
    details = [];
  const areaAdj =
    (areaSegment(subject.area) - areaSegment(comp.area)) *
    HOMOG_COEFFICIENTS.area;
  if (areaAdj) {
    total += areaAdj;
    details.push({ f: "Área", v: areaAdj });
  }
  if (subject.hasGarage !== comp.hasGarage) {
    const adj =
      subject.hasGarage && !comp.hasGarage
        ? -HOMOG_COEFFICIENTS.garage
        : HOMOG_COEFFICIENTS.garage;
    total += adj;
    details.push({ f: "Garagem", v: adj });
  }
  if (subject.hasElevator !== comp.hasElevator) {
    const adj =
      subject.hasElevator && !comp.hasElevator
        ? -HOMOG_COEFFICIENTS.elevator
        : HOMOG_COEFFICIENTS.elevator;
    total += adj;
    details.push({ f: "Elevador", v: adj });
  }
  const condAdj =
    (conditionScore(subject.condition) - conditionScore(comp.condition)) *
    HOMOG_COEFFICIENTS.condition;
  if (condAdj) {
    total += condAdj;
    details.push({ f: "Estado", v: condAdj });
  }
  total = Math.max(
    -HOMOG_COEFFICIENTS.MAX_TOTAL,
    Math.min(HOMOG_COEFFICIENTS.MAX_TOTAL, total),
  );
  return {
    adjustedPricePerSqm: comp.pricePerSqm * (1 + total),
    totalCoeff: total,
    details,
  };
}

function runComparisonMethod(subject, comparables) {
  const valid = comparables.filter(
    (c) =>
      c.distanceMeters <= 1500 &&
      Math.abs(c.area - subject.area) / subject.area <= 0.35 &&
      c.pricePerSqm > 500,
  );
  if (valid.length < 3) return null;
  const adjusted = valid.map((c) => ({ ...c, ...homogenize(subject, c) }));
  const prices = adjusted
    .map((c) => c.adjustedPricePerSqm)
    .sort((a, b) => a - b);
  const q1 = percentileArr(prices, 25),
    q3 = percentileArr(prices, 75),
    iqr = q3 - q1;
  const filtered = prices.filter(
    (p) => p >= q1 - 1.5 * iqr && p <= q3 + 1.5 * iqr,
  );
  if (!filtered.length) return null;
  const p15 = Math.round(percentileArr(filtered, 15));
  const p50 = Math.round(percentileArr(filtered, 50));
  const p85 = Math.round(percentileArr(filtered, 85));
  const cv = meanArr(filtered) > 0 ? (iqr / meanArr(filtered)) * 100 : 50;
  const confidence = Math.min(
    98,
    Math.max(20, Math.round(50 + valid.length * 3.5 - cv * 0.5)),
  );
  return {
    pricePerSqmMin: p15,
    pricePerSqmFair: p50,
    pricePerSqmMax: p85,
    minPrice: Math.round(p15 * subject.area),
    fairPrice: Math.round(p50 * subject.area),
    maxPrice: Math.round(p85 * subject.area),
    confidence,
    comparablesUsed: adjusted,
    totalSampled: comparables.length,
  };
}

// ── OVERPASS API – POIs ───────────────────────────────────────────
async function fetchPOIs(lat, lng, radiusM = 1000) {
  const tagFilters = POI_CATEGORIES.flatMap((cat) =>
    cat.tags.map(
      ([k, v]) =>
        `node["${k}"="${v}"](around:${radiusM},${lat},${lng});\nway["${k}"="${v}"](around:${radiusM},${lat},${lng});`,
    ),
  ).join("\n");
  try {
    const resp = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: `data=${encodeURIComponent(`[out:json][timeout:20];\n(\n${tagFilters}\n);\nout center 150;`)}`,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(18000),
    });
    const data = await resp.json();
    const elements = data.elements || [];
    return POI_CATEGORIES.map((cat) => {
      const items = elements
        .filter((el) => cat.tags.some(([k, v]) => el.tags?.[k] === v))
        .map((el) => ({
          name: el.tags?.name || el.tags?.["name:pt"] || cat.label,
          dist: Math.round(
            haversineDistanceVal(
              lat,
              lng,
              el.lat || el.center?.lat,
              el.lon || el.center?.lon,
            ),
          ),
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 4);
      return items.length ? { ...cat, items } : null;
    }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

// ── ORQUESTRADOR PRINCIPAL ────────────────────────────────────────
async function runValuation(mode) {
  let subject, resultContainerId, pinId, d_pin;

  if (mode === "sce") {
    const d = allData[currentPopIdx];
    if (!d?.lat) {
      toast("Este pin não tem localização.", "err");
      return;
    }
    d_pin = d;
    subject = {
      lat: d.lat,
      lng: d.lng,
      area: parseInt(d.area || d.areaUtil || d.areaTotal || "80") || 80,
      typology: d.tipo || "Habitação",
      bedrooms: extractBedroomsFromText(d.morada + " " + (d.tipo || "")),
      hasGarage: /garag/i.test(d.morada + (d.tipo || "")),
      hasElevator: /elevad/i.test(d.morada + (d.tipo || "")),
      condition: "good",
      address: [d.morada, d.local, d.conc].filter(Boolean).join(", "),
    };
    resultContainerId = "valuation-result-sce";
    pinId = `sce_${d.idx}`;
  } else {
    const pin = customPins.find((p) => p.id === editingCPinId);
    if (!pin?.lat) {
      toast("Este pin não tem localização.", "err");
      return;
    }
    d_pin = pin;
    subject = {
      lat: pin.lat,
      lng: pin.lng,
      area: parseInt(pin.area || "80") || 80,
      typology: pin.tipo || "Habitação",
      bedrooms: extractBedroomsFromText(pin.morada || ""),
      hasGarage: /garag/i.test(pin.morada || ""),
      hasElevator: /elevad/i.test(pin.morada || ""),
      condition: "good",
      address: [pin.morada, pin.local, pin.conc].filter(Boolean).join(", "),
    };
    resultContainerId = "valuation-result-cpin";
    pinId = `cpin_${pin.id}`;
  }

  const resultEl = document.getElementById(resultContainerId);
  if (!resultEl) return;

  // Cache
  if (valuationCache[pinId]) {
    renderValuationResult(valuationCache[pinId], resultEl);
    resultEl.style.display = "block";
    return;
  }

  resultEl.style.display = "block";
  resultEl.innerHTML = `<div class="val-loading"><div class="val-spinner"></div><span>A iniciar avaliação…</span></div>`;

  const btn = document.getElementById(
    mode === "sce" ? "btn-run-valuation-sce" : "btn-run-valuation-cpin",
  );
  if (btn) {
    btn.disabled = true;
    btn.textContent = "A calcular…";
  }

  try {
    let allComparables = [];
    let scraperStatus = "";

    // FONTE A — Internos MIPA
    toast("A procurar comparáveis MIPA…", "inf");
    allComparables.push(...getInternalComparables(subject));

    // FONTE B — Scraper Python local
    const isOnline = await checkScraperHealth();
    if (isOnline) {
      resultEl.innerHTML = `
        <div class="val-loading">
          <div class="val-spinner"></div>
          <span>A scraping <strong>imovirtual · supercasa · casayes</strong>…<br>
          <span style="font-size:9px;color:var(--t3)">Aguarda até 60s — Playwright em execução</span></span>
        </div>`;
      toast("Scraper online — a recolher comparáveis reais…", "inf");
      const scraperData = await fetchFromScraperAPI(
        subject,
        d_pin?.freg || "",
        d_pin?.conc || "",
      );
      const scraperComps = convertScraperListings(
        scraperData.listings || [],
        subject,
      );
      allComparables.push(...scraperComps);
      scraperStatus =
        Object.entries(scraperData.portais || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join(" · ") || "scraper: 0";
    } else {
      scraperStatus = "Scraper offline";
      toast("Scraper offline — a usar refs. de mercado RAM", "inf");
    }

    // Deduplicar
    const deduplicated = deduplicateComps(allComparables);

    // Fallback RAM se insuficiente
    let usedSynthetic = false;
    let finalComparables = deduplicated;
    if (deduplicated.length < 3) {
      const refPrices = getReferencePrice(d_pin?.freg || "", d_pin?.conc || "");
      finalComparables = [
        ...deduplicated,
        ...generateCalibratedComparables(subject, refPrices, 8),
      ];
      usedSynthetic = true;
    }

    // POIs
    toast("A carregar pontos de interesse…", "inf");
    const pois = await fetchPOIs(subject.lat, subject.lng, 1000);

    const valuation = runComparisonMethod(subject, finalComparables);

    const result = {
      subject,
      valuation,
      comparables: finalComparables
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, 5),
      comparablesUsed: valuation?.comparablesUsed || [],
      rawCount: allComparables.length,
      deduplicatedCount: finalComparables.length,
      pois,
      usedSynthetic,
      scraperStatus,
      generatedAt: new Date().toLocaleString("pt-PT"),
    };

    valuationCache[pinId] = result;
    renderValuationResult(result, resultEl);
    toast("Avaliação concluída!", "ok");
  } catch (err) {
    resultEl.innerHTML = `<div class="val-error">Erro: ${err.message}</div>`;
    console.error("Valuation error:", err);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "🏷️ Avaliar este imóvel";
    }
  }
}

// ── RENDERIZAÇÃO ──────────────────────────────────────────────────
function renderValuationResult(result, el) {
  const {
    subject,
    valuation,
    comparables,
    pois,
    rawCount,
    deduplicatedCount,
    generatedAt,
    usedSynthetic,
    scraperStatus,
  } = result;

  el.innerHTML = `
  <div class="val-result">
    <div class="vt-info" style="margin:0">
      <strong>${subject.address || "Imóvel"}</strong><br>
      <span style="font-family:'JetBrains Mono',monospace;font-size:9px;color:var(--t3)">
        ${subject.area}m² · ${deduplicatedCount} comparáveis
        ${usedSynthetic ? "(refs. RAM)" : "(reais)"} · ${scraperStatus} · ${generatedAt}
      </span>
    </div>

    ${
      !valuation
        ? `
      <div class="val-error">
        Comparáveis insuficientes após fallback. Verifica a localização do pin.
      </div>
    `
        : `
    <div>
      <div class="val-section-title">Valor de Mercado</div>
      <div class="val-prices">
        <div class="val-price-col">
          <span class="val-price-label">Mínimo</span>
          <span class="val-price-val">${fmtEur(valuation.minPrice)}</span>
          <span class="val-price-sqm">${fmtEur(valuation.pricePerSqmMin)}/m²</span>
        </div>
        <div class="val-price-col">
          <span class="val-price-label">Valor Justo ✦</span>
          <span class="val-price-val fair">${fmtEur(valuation.fairPrice)}</span>
          <span class="val-price-sqm">${fmtEur(valuation.pricePerSqmFair)}/m²</span>
        </div>
        <div class="val-price-col">
          <span class="val-price-label">Máximo</span>
          <span class="val-price-val">${fmtEur(valuation.maxPrice)}</span>
          <span class="val-price-sqm">${fmtEur(valuation.pricePerSqmMax)}/m²</span>
        </div>
      </div>
    </div>
    <div class="val-confidence">
      <span class="val-conf-label">
        <span>Índice de Confiança</span>
        <span style="color:var(--t1);font-weight:700">${valuation.confidence}%</span>
      </span>
      <div class="val-conf-bar">
        <div class="val-conf-fill" style="width:${valuation.confidence}%"></div>
      </div>
    </div>
    `
    }

    ${
      comparables.length
        ? `
    <div>
      <div class="val-section-title">Comparáveis (${comparables.length})</div>
      <div class="val-comp-list">
        ${comparables
          .map((c) => {
            const h = result.comparablesUsed?.find((x) => x.id === c.id);
            const adj = h?.totalCoeff;
            return `<div class="val-comp-card">
            <div class="val-comp-head">
              <span class="val-comp-source">${c.source}</span>
              <span class="val-comp-title">${c.title}</span>
            </div>
            <div class="val-comp-stats">
              <span>💶 ${fmtEur(c.price)}</span>
              <span>📐 ${c.area}m²</span>
              <span>📍 ${Math.round(c.distanceMeters)}m</span>
              <span>💡 ${fmtEur(c.pricePerSqm)}/m²</span>
              ${adj !== undefined ? `<span class="val-comp-adj ${adj >= 0 ? "pos" : "neg"}">⚖️ ${(adj * 100).toFixed(1)}%</span>` : ""}
            </div>
            ${c.url ? `<a class="val-comp-link" href="${c.url}" target="_blank">Ver anúncio →</a>` : ""}
          </div>`;
          })
          .join("")}
      </div>
    </div>`
        : ""
    }

    ${
      pois.length
        ? `
    <div>
      <div class="val-section-title">Pontos de Interesse (1km)</div>
      <div class="val-poi-grid">
        ${pois
          .map(
            (cat) => `
          <div class="val-poi-cat">
            <div class="val-poi-cat-title">${cat.icon} ${cat.label}</div>
            ${cat.items
              .map(
                (p) => `
              <div class="val-poi-item">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${p.name}</span>
                <span class="val-poi-dist">${p.dist}m</span>
              </div>`,
              )
              .join("")}
          </div>`,
          )
          .join("")}
      </div>
    </div>`
        : ""
    }

    <div style="font-size:9px;color:var(--t3);border-top:1px solid var(--b1);padding-top:8px;line-height:1.5">
      Método Comparativo com Homogeneização · P15/P50/P85 após IQR ·
      ${
        usedSynthetic
          ? "⚠️ Baseado em referências RAM (INE/APEMIP 2024) — sem comparáveis externos"
          : "Fontes: imovirtual · supercasa · casayes · MIPA SCE"
      } ·
      POIs: OpenStreetMap · APJ MIPA v${VALUATION_VERSION}
    </div>
  </div>`;
}

// ── PATCH setPopTab / setCPinTab ──────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    const origSetPopTab = window.setPopTab;
    window.setPopTab = function (name) {
      if (name === "valuation") {
        document
          .querySelectorAll("#overlay .pop-tab")
          .forEach((t) => t.classList.remove("active"));
        document
          .querySelectorAll("#overlay .pop-panel")
          .forEach((p) => p.classList.remove("active"));
        document
          .querySelector("#overlay .pop-tab:last-child")
          ?.classList.add("active");
        const panel = document.getElementById("poptab-valuation");
        if (panel) panel.classList.add("active");

        const d = allData?.[currentPopIdx];
        const info = document.getElementById("vt-info-sce");
        if (info && d) {
          info.innerHTML = `
            <strong style="color:var(--t1)">${[d.morada, d.local, d.conc].filter(Boolean).join(", ") || "Imóvel"}</strong><br>
            Tipo: <strong>${d.tipo || "—"}</strong> · Classe: <strong>${d.classe || "—"}</strong> · Perito: <strong>${d.perito || "—"}</strong><br>
            <span style="font-size:9px;color:var(--t3)">📍 ${d.lat ? d.lat.toFixed(5) + ", " + d.lng.toFixed(5) : "sem coordenadas"}
            ${!d.lat ? '<span style="color:var(--red)"> ⚠️ sem localização</span>' : ""}</span>`;
        }

        checkScraperHealth().then((online) => {
          const dot = document.getElementById("scraper-dot");
          const label = document.getElementById("scraper-label");
          if (dot)
            dot.style.background = online ? "var(--green)" : "var(--red)";
          if (label)
            label.textContent = online
              ? "Scraper online — imovirtual · supercasa · casayes"
              : "Scraper offline — uvicorn scraper_api:app --port 8765";
        });
        return;
      }
      origSetPopTab(name);
    };

    const origSetCPinTab = window.setCPinTab;
    window.setCPinTab = function (name) {
      if (name === "valuation") {
        document
          .querySelectorAll("#cpop-popup .pop-tab")
          .forEach((t) => t.classList.remove("active"));
        document
          .querySelectorAll("#cpop-popup .pop-panel")
          .forEach((p) => p.classList.remove("active"));
        document
          .querySelector("#cpop-popup .pop-tab:last-child")
          ?.classList.add("active");
        const panel = document.getElementById("cptab-valuation");
        if (panel) panel.classList.add("active");

        const pin = customPins?.find((p) => p.id === editingCPinId);
        const info = document.getElementById("vt-info-cpin");
        if (info && pin) {
          info.innerHTML = `
            <strong style="color:var(--t1)">${[pin.morada, pin.local, pin.conc].filter(Boolean).join(", ") || "Pin personalizado"}</strong><br>
            <span style="font-size:9px;color:var(--t3)">📍 ${pin.lat ? pin.lat.toFixed(5) + ", " + pin.lng.toFixed(5) : "sem coordenadas"}
            ${!pin.lat ? '<span style="color:var(--red)"> ⚠️ sem localização</span>' : ""}</span>`;
        }
        return;
      }
      origSetCPinTab(name);
    };
  }, 200);
});
