import { useState, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import {
  parseInitPage,
  parseResultPage,
  buildSearchParams,
  buildPageNavParams,
  type ScrapedCertificate,
  type SceSelectOption,
  type ParsedInitPage,
} from "../scrapeParser";
import { SCRAPE_JS, makeClickPageJS } from "../browserScripts";

// ── types ──────────────────────────────────────────────────────────────────────

export type ScrapeStep = "select" | "browser" | "scraping" | "preview" | "geocoding" | "import";

export interface ScrapeTarget {
  municipalityValue: string;
  municipalityLabel: string;
  parishValue: string; // "" = all parishes in municipality
  parishLabel: string;
}

export interface ScrapeProgress {
  target: ScrapeTarget;
  currentPage: number;
  totalPages: number;
  certsFound: number;
}

interface SceResponse {
  html: string;
  status: number;
  ok: boolean;
}

interface PageData {
  certs: ScrapedCertificate[];
  totalPages: number;
  firstId: string;
}

interface UseScraper {
  // state
  step: ScrapeStep;
  initData: ParsedInitPage | null;
  targets: ScrapeTarget[];
  progress: ScrapeProgress | null;
  certificates: ScrapedCertificate[];
  error: string | null;
  isLoading: boolean;

  // actions
  loadInitPage: () => Promise<void>;
  loadFromXlsx: (certs: ScrapedCertificate[]) => void;
  addTarget: (t: ScrapeTarget) => void;
  removeTarget: (i: number) => void;
  startScraping: () => Promise<void>;
  cancelScraping: () => void;
  openBrowser: () => Promise<void>;
  startBrowserScrape: () => Promise<void>;
  closeBrowser: () => void;
  goToStep: (s: ScrapeStep) => void;
  reset: () => void;
}

// ── event helpers ──────────────────────────────────────────────────────────────

/** Wait for the first of several Tauri events. Returns { name, payload }. */
function waitForSceAny(
  eventNames: string[],
  timeoutMs: number,
): Promise<{ name: string; payload: string }> {
  return new Promise((resolve, reject) => {
    const unlisteners: UnlistenFn[] = [];

    const timer = setTimeout(() => {
      unlisteners.forEach((fn) => fn());
      // Timeout resolves as a timeout event rather than rejecting,
      // so the caller can decide whether to continue or stop.
      resolve({ name: "sce-page-timeout", payload: "{}" });
    }, timeoutMs);

    Promise.all(
      eventNames.map((name) =>
        listen<string>(name, (event) => {
          clearTimeout(timer);
          unlisteners.forEach((fn) => fn());
          resolve({ name, payload: event.payload ?? "{}" });
        }).then((fn) => unlisteners.push(fn)),
      ),
    ).catch((err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

// ── hook ───────────────────────────────────────────────────────────────────────

export function useScraper(): UseScraper {
  const [step, setStep] = useState<ScrapeStep>("select");
  const [initData, setInitData] = useState<ParsedInitPage | null>(null);
  const [targets, setTargets] = useState<ScrapeTarget[]>([]);
  const [progress, setProgress] = useState<ScrapeProgress | null>(null);
  const [certificates, setCertificates] = useState<ScrapedCertificate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const cancelRef = useRef(false);

  // ── load initial SCE page (HTTP — may be blocked by Cloudflare) ─────────────

  const loadInitPage = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await invoke("sce_reset");
      const resp = await invoke<SceResponse>("sce_init");
      if (!resp.ok) {
        if (resp.status === 403 || resp.status === 503) {
          throw new Error(
            `SCE bloqueou o pedido (HTTP ${resp.status} — Cloudflare). ` +
              "Usa o método XLSX ou o browser real.",
          );
        }
        throw new Error(`SCE respondeu com HTTP ${resp.status}`);
      }
      const parsed = parseInitPage(resp.html);
      setInitData(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── target management ────────────────────────────────────────────────────────

  const addTarget = useCallback((t: ScrapeTarget) => {
    setTargets((prev) => {
      const exists = prev.some(
        (x) =>
          x.municipalityValue === t.municipalityValue &&
          x.parishValue === t.parishValue,
      );
      return exists ? prev : [...prev, t];
    });
  }, []);

  const removeTarget = useCallback((i: number) => {
    setTargets((prev) => prev.filter((_, idx) => idx !== i));
  }, []);

  // ── HTTP scraping (legacy — likely blocked by Cloudflare) ────────────────────

  const startScraping = useCallback(async () => {
    if (!initData || targets.length === 0) return;
    cancelRef.current = false;
    setStep("scraping");
    setError(null);
    const allCerts: ScrapedCertificate[] = [];

    for (const target of targets) {
      if (cancelRef.current) break;

      await invoke("sce_reset");
      const initResp = await invoke<SceResponse>("sce_init");
      if (!initResp.ok) {
        setError(`Falha ao inicializar sessão para ${target.municipalityLabel}`);
        break;
      }
      const freshInit = parseInitPage(initResp.html);
      let hiddenFields = freshInit.hiddenFields;

      const searchParams = buildSearchParams(
        hiddenFields,
        target.municipalityValue,
        target.parishValue,
      );

      let resp: SceResponse;
      try {
        resp = await invoke<SceResponse>("sce_post", { formParams: searchParams });
      } catch (e) {
        setError(`Erro na pesquisa: ${e instanceof Error ? e.message : e}`);
        break;
      }

      if (!resp.ok) {
        setError(`SCE respondeu HTTP ${resp.status} para ${target.municipalityLabel}`);
        break;
      }

      let page1 = parseResultPage(resp.html);
      hiddenFields = page1.hiddenFields;
      allCerts.push(...page1.certificates);

      setProgress({
        target,
        currentPage: 1,
        totalPages: page1.totalPages,
        certsFound: allCerts.length,
      });

      for (let p = 2; p <= page1.totalPages; p++) {
        if (cancelRef.current) break;

        await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));

        const navParams = buildPageNavParams(hiddenFields, p);
        try {
          resp = await invoke<SceResponse>("sce_post", { formParams: navParams });
        } catch (e) {
          setError(`Erro na página ${p}: ${e instanceof Error ? e.message : e}`);
          break;
        }

        const pageData = parseResultPage(resp.html);
        hiddenFields = pageData.hiddenFields;

        if (pageData.certificates.length === 0) break;

        allCerts.push(...pageData.certificates);
        setProgress({
          target,
          currentPage: p,
          totalPages: page1.totalPages,
          certsFound: allCerts.length,
        });
      }
    }

    setCertificates(allCerts);
    setStep(allCerts.length > 0 ? "preview" : "select");
    if (allCerts.length === 0 && !cancelRef.current) {
      setError("Nenhum certificado encontrado. Verifica os filtros de pesquisa.");
    }
  }, [initData, targets]);

  const cancelScraping = useCallback(() => {
    cancelRef.current = true;
  }, []);

  // ── browser-based scraping (real WebView, bypasses Cloudflare) ───────────────

  const openBrowser = useCallback(async () => {
    setError(null);
    try {
      await invoke("sce_open_browser");
      setStep("browser");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const closeBrowser = useCallback(() => {
    invoke("sce_close_browser").catch(() => {});
  }, []);

  const startBrowserScrape = useCallback(async () => {
    cancelRef.current = false;
    setStep("scraping");
    setError(null);
    const allCerts: ScrapedCertificate[] = [];

    const browserTarget: ScrapeTarget = {
      municipalityValue: "",
      municipalityLabel: "SCE Browser",
      parishValue: "",
      parishLabel: "",
    };

    try {
      // Set up listener BEFORE injecting so we never miss the event
      const page1Promise = waitForSceAny(["sce-page-data", "sce-page-error"], 20000);
      await invoke("sce_inject", { js: SCRAPE_JS });
      const page1Result = await page1Promise;

      if (page1Result.name === "sce-page-error") {
        const msg = JSON.parse(page1Result.payload || "{}") as { message?: string };
        throw new Error(msg.message ?? "Erro ao extrair página 1");
      }

      const page1 = JSON.parse(page1Result.payload) as PageData;

      if (page1.certs.length === 0) {
        setError("Nenhum certificado encontrado. Fez a pesquisa no browser SCE?");
        setStep("browser");
        return;
      }

      allCerts.push(...page1.certs.filter((c) => c.certificate_number !== "N/D"));
      setProgress({
        target: browserTarget,
        currentPage: 1,
        totalPages: page1.totalPages,
        certsFound: allCerts.length,
      });

      let prevFirstId = page1.firstId;

      for (let p = 2; p <= page1.totalPages; p++) {
        if (cancelRef.current) break;

        // Human-like delay between pages (3–8 s)
        await new Promise((r) => setTimeout(r, 3000 + Math.random() * 5000));

        // Click next page + poll for content change
        const readyPromise = waitForSceAny(
          ["sce-page-ready", "sce-page-timeout", "sce-page-error"],
          25000,
        );
        await invoke("sce_inject", { js: makeClickPageJS(prevFirstId, p) });
        const readyResult = await readyPromise;

        if (cancelRef.current) break;

        if (readyResult.name !== "sce-page-ready") {
          // Timeout or error — stop and keep what we have
          break;
        }

        const readyData = JSON.parse(readyResult.payload || "{}") as { firstId?: string };
        prevFirstId = readyData.firstId ?? prevFirstId;

        // Scrape the new page
        const pagePromise = waitForSceAny(["sce-page-data", "sce-page-error"], 15000);
        await invoke("sce_inject", { js: SCRAPE_JS });
        const pageResult = await pagePromise;

        if (pageResult.name === "sce-page-error") break;

        const pageData = JSON.parse(pageResult.payload) as PageData;
        if (pageData.certs.length === 0) break;

        allCerts.push(...pageData.certs.filter((c) => c.certificate_number !== "N/D"));
        setProgress({
          target: browserTarget,
          currentPage: p,
          totalPages: page1.totalPages,
          certsFound: allCerts.length,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      invoke("sce_close_browser").catch(() => {});
    }

    setCertificates(allCerts);
    if (allCerts.length > 0) {
      setStep("preview");
    } else if (!cancelRef.current) {
      setStep("browser");
      setError("Nenhum certificado extraído.");
    }
  }, []);

  // ── helpers ───────────────────────────────────────────────────────────────────

  const loadFromXlsx = useCallback((certs: ScrapedCertificate[]) => {
    setCertificates(certs);
    setStep("preview");
  }, []);

  const goToStep = useCallback((s: ScrapeStep) => setStep(s), []);

  const reset = useCallback(() => {
    cancelRef.current = true;
    invoke("sce_close_browser").catch(() => {});
    setStep("select");
    setInitData(null);
    setTargets([]);
    setProgress(null);
    setCertificates([]);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    step,
    initData,
    targets,
    progress,
    certificates,
    error,
    isLoading,
    loadInitPage,
    loadFromXlsx,
    addTarget,
    removeTarget,
    startScraping,
    cancelScraping,
    openBrowser,
    startBrowserScrape,
    closeBrowser,
    goToStep,
    reset,
  };
}

// Re-export for consumers
export type { ScrapedCertificate, SceSelectOption };
