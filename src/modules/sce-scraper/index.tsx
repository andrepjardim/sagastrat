import { useState } from "react";
import {
  Globe,
  RefreshCw,
  AlertCircle,
  Search,
  Eye,
  Download,
  FileSpreadsheet,
  ChevronDown,
  ChevronRight,
  MonitorPlay,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScraper } from "./hooks/useScraper";
import { ParishSelector } from "./components/ParishSelector";
import { ScrapeProgress } from "./components/ScrapeProgress";
import { CertificateTable } from "./components/CertificateTable";
import { ImportPanel } from "./components/ImportPanel";
import { XlsxImporter } from "./components/XlsxImporter";
import { FailedGeocodesPanel } from "./components/FailedGeocodesPanel";
import { useGeocoderContext } from "@/providers/GeocoderProvider";

// ── step indicator ─────────────────────────────────────────────────────────────

const STEPS = [
  { id: "select",   label: "Selecionar",  icon: Search      },
  { id: "browser",  label: "Browser",     icon: Globe       },
  { id: "scraping", label: "A extrair",   icon: RefreshCw   },
  { id: "preview",  label: "Pré-ver",     icon: Eye         },
  { id: "import",   label: "Importar",    icon: Download    },
] as const;

function StepIndicator({ currentStep }: { currentStep: string }) {
  const idx =
    currentStep === "geocoding"
      ? 4
      : STEPS.findIndex((s) => s.id === currentStep);

  return (
    <div className="flex items-center gap-1">
      {STEPS.map((step, i) => {
        const active = i === idx;
        const done   = i < idx;
        const Icon   = step.icon;
        return (
          <div key={step.id} className="flex items-center">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : done
                  ? "bg-muted text-muted-foreground"
                  : "text-muted-foreground/50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{step.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`h-px w-6 mx-1 ${done || active ? "bg-primary/40" : "bg-border"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── geocoding progress banner (shown while background geocoding is active) ─────

function GeocodingBanner() {
  const { geocoding, geocodedCount, failedCount, total, cancelGeocoding } = useGeocoderContext();
  if (!geocoding) return null;
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-primary/5 border-b text-sm shrink-0">
      <MapPin className="h-4 w-4 text-primary animate-pulse shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="font-medium">Geocodificação em curso…</span>
        <span className="text-muted-foreground ml-2">
          {geocodedCount + failedCount} / {total}
          {failedCount > 0 && ` · ${failedCount} sem resultado`}
        </span>
      </div>
      <Button variant="outline" size="sm" onClick={cancelGeocoding} className="shrink-0">
        Cancelar
      </Button>
    </div>
  );
}

// ── main component ─────────────────────────────────────────────────────────────

export default function SceScraperModule() {
  const {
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
  } = useScraper();

  const [liveOpen, setLiveOpen] = useState(false);

  const completedTargets = progress
    ? targets.findIndex(
        (t) =>
          t.municipalityValue === progress.target.municipalityValue &&
          t.parishValue === progress.target.parishValue,
      )
    : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-background shrink-0">
        <div className="flex items-center gap-3">
          <Globe className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-base font-semibold leading-none">SCE Scraper</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              sce.pt — Certificados Energéticos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StepIndicator currentStep={step} />
          <Button variant="ghost" size="icon" onClick={reset} title="Reiniciar">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Persistent geocoding progress banner */}
      <GeocodingBanner />

      {/* Body */}
      <div className="flex-1 overflow-auto p-6">
        {/* Global error banner */}
        {error && (
          <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-4 py-3 mb-5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* ── STEP: select ─────────────────────────────────────────────────── */}
        {step === "select" && (
          <div className="max-w-2xl space-y-6">

            {/* PRIMARY: XLSX import */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">Importar XLSX do scraper Python</h2>
                <span className="text-xs bg-primary/15 text-primary rounded-full px-2 py-0.5 font-medium">
                  Recomendado
                </span>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Corre o scraper Python (<code>sce_scraper_v9.py</code>) que já
                contorna o Cloudflare Turnstile, e depois importa aqui os ficheiros{" "}
                <code>SCE_*.xlsx</code> gerados.
              </p>
              <XlsxImporter
                onLoad={(certs, names) => {
                  loadFromXlsx(certs);
                  void names;
                }}
              />
            </div>

            <div className="flex items-center gap-3 text-muted-foreground/50">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs">ou</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* SECONDARY: live browser scraper (collapsible) */}
            <div className="border rounded-lg overflow-hidden">
              <button
                className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                onClick={() => setLiveOpen((v) => !v)}
              >
                <span className="flex items-center gap-2">
                  <MonitorPlay className="h-4 w-4 text-muted-foreground" />
                  Extrair ao vivo do sce.pt (browser real)
                </span>
                {liveOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {liveOpen && (
                <div className="px-4 pb-4 space-y-4 border-t">
                  <p className="text-xs text-muted-foreground mt-3">
                    Abre um browser WebView2 com sce.pt. Se o Cloudflare deixar passar,
                    preenches a pesquisa e o MIPA extrai sozinho. Se a janela aparecer
                    em branco por mais de 30 s, o Cloudflare bloqueou — fecha com{" "}
                    <strong>Cancelar</strong> abaixo e usa o método XLSX.
                  </p>

                  <Button
                    onClick={openBrowser}
                    size="sm"
                    className="gap-2"
                  >
                    <Globe className="h-4 w-4" />
                    Abrir browser SCE
                  </Button>

                  {/* Keep legacy HTTP path for power users */}
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer select-none hover:text-foreground">
                      Extracção HTTP directa (avançado)
                    </summary>
                    <div className="mt-2 space-y-3 pl-2 border-l">
                      <p>Tentativa sem browser — bloqueada pelo Cloudflare na maioria das sessões.</p>
                      {isLoading ? (
                        <div className="space-y-2">
                          <div className="h-9 w-50 bg-muted animate-pulse rounded" />
                          <div className="h-9 w-50 bg-muted animate-pulse rounded" />
                        </div>
                      ) : (
                        <ParishSelector
                          municipalities={initData?.municipalities ?? []}
                          parishes={initData?.parishes ?? []}
                          targets={targets}
                          onAdd={addTarget}
                          onRemove={removeTarget}
                        />
                      )}
                      <div className="flex gap-2">
                        <Button
                          onClick={startScraping}
                          disabled={targets.length === 0 || isLoading}
                          size="sm"
                          variant="outline"
                          className="gap-2"
                        >
                          <Globe className="h-4 w-4" />
                          Iniciar ({targets.length})
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={loadInitPage}
                          disabled={isLoading}
                          className="gap-2"
                        >
                          <RefreshCw className="h-4 w-4" />
                          Recarregar
                        </Button>
                      </div>
                    </div>
                  </details>
                </div>
              )}
            </div>
          {/* Persistent list of certs that failed geocoding */}
          <FailedGeocodesPanel />
          </div>
        )}

        {/* ── STEP: browser — waiting for user to search ───────────────────── */}
        {step === "browser" && (
          <div className="max-w-lg space-y-5">
            <div className="flex items-start gap-3 p-5 border rounded-lg bg-muted/30">
              <Globe className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h2 className="text-sm font-semibold">Browser SCE aberto</h2>
                <ol className="text-sm text-muted-foreground space-y-1.5 list-decimal list-inside">
                  <li>Aguarda o carregamento da página (pode demorar 15–30 s)</li>
                  <li>
                    Preenche os filtros no browser:{" "}
                    <strong>Concelho</strong>, Freguesia, etc.
                  </li>
                  <li>
                    Clica <strong>PESQUISAR</strong> e aguarda os resultados aparecerem
                  </li>
                  <li>
                    Quando os resultados estiverem visíveis, clica{" "}
                    <strong>Pronto</strong> abaixo
                  </li>
                </ol>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 border border-amber-200 rounded-lg bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 dark:text-amber-400">
                <strong>Janela em branco?</strong> O Cloudflare bloqueou o WebView2.
                Clica <strong>Cancelar</strong> abaixo e usa o método XLSX (scraper Python).
                Não uses o X da janela do browser — usa sempre o botão Cancelar.
              </p>
            </div>

            <div className="flex gap-3">
              <Button onClick={startBrowserScrape} className="gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Pronto — Iniciar extracção
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  closeBrowser();
                  goToStep("select");
                }}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP: scraping ───────────────────────────────────────────────── */}
        {step === "scraping" && (
          <div className="max-w-lg">
            <h2 className="text-sm font-semibold mb-4">A extrair certificados…</h2>
            <ScrapeProgress
              progress={progress}
              totalTargets={Math.max(targets.length, 1)}
              completedTargets={completedTargets}
              onCancel={cancelScraping}
            />
          </div>
        )}

        {/* ── STEP: preview ────────────────────────────────────────────────── */}
        {step === "preview" && (
          <div className="flex flex-col h-full min-h-0 gap-4">
            <div className="flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm font-semibold">Pré-visualizar certificados</h2>
                <p className="text-xs text-muted-foreground">
                  {certificates.length} certificado{certificates.length !== 1 ? "s" : ""} prontos
                  para importar
                </p>
              </div>
              <Button onClick={() => goToStep("import")} className="gap-2">
                <Download className="h-4 w-4" />
                Importar para Supabase
              </Button>
            </div>

            <div className="flex-1 min-h-0" style={{ height: "calc(100vh - 280px)" }}>
              <CertificateTable certificates={certificates} />
            </div>
          </div>
        )}

        {/* ── STEP: import / geocoding ─────────────────────────────────────── */}
        {(step === "import" || step === "geocoding") && (
          <div className="max-w-xl">
            <h2 className="text-sm font-semibold mb-4">Importar para Supabase</h2>
            <ImportPanel certificates={certificates} onDone={reset} />
          </div>
        )}
      </div>
    </div>
  );
}
