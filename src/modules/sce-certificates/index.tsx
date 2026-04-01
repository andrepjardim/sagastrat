import { Award, RefreshCw, MapPin, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGeocoderContext } from "@/providers/GeocoderProvider";
import { getAllNonGeocodedCertificates } from "@/core/services/sceService";
import { useCertificates } from "./hooks/useCertificates";
import { FilterBar } from "./components/FilterBar";
import { StatsBar } from "./components/StatsBar";
import { CertificatesTable } from "./components/CertificatesTable";
import { FailedGeocodesPanel } from "./components/FailedGeocodesPanel";

// ── Geocoding progress banner ─────────────────────────────────────────────────

function GeocodingBanner() {
  const { geocoding, geocodedCount, failedCount, total, cancelGeocoding } =
    useGeocoderContext();
  if (!geocoding) return null;
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border-b text-sm shrink-0">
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

// ── helpers ───────────────────────────────────────────────────────────────────

function formatLastRefreshed(date: Date | null): string {
  if (!date) return "";
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "agora mesmo";
  if (mins === 1) return "há 1 min";
  return `há ${mins} min`;
}

// ── main component ────────────────────────────────────────────────────────────

export default function SceCertificatesModule() {
  const {
    certs,
    total,
    loading,
    refreshing,
    stats,
    municipalities,
    parishes,
    filters,
    lastRefreshed,
    error,
    importState,
    refresh,
    updateFilter,
    clearFilters,
    loadMore,
    importCert,
    updateCertCoords,
  } = useCertificates();

  const { geocoding, startGeocoding } = useGeocoderContext();

  async function handleStartGeocoding() {
    const pending = await getAllNonGeocodedCertificates();
    await startGeocoding(pending);
    // After geocoding finishes, refresh stats and list
    refresh();
  }

  const pendingGeocode = stats?.pending_geocode ?? 0;

  return (
    <div className="flex flex-col h-full">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-background shrink-0">
        <div className="flex items-center gap-2.5">
          <Award className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-base font-semibold leading-none">SCE Certificados</h1>
            {lastRefreshed && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Actualizado {formatLastRefreshed(lastRefreshed)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {total > 0 && (
            <span className="text-sm text-muted-foreground">
              {certs.length} / {total.toLocaleString()}
            </span>
          )}

          {/* Geocode pending button */}
          {pendingGeocode > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleStartGeocoding}
              disabled={geocoding || loading}
              className="gap-1.5"
            >
              {geocoding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MapPin className="h-3.5 w-3.5 text-amber-500" />
              )}
              Geocodificar {pendingGeocode.toLocaleString()} pendentes
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={refresh}
            disabled={refreshing || loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {/* ── Geocoding progress banner ────────────────────────────────────── */}
      <GeocodingBanner />

      {/* ── Error ───────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-2.5 text-sm text-destructive bg-destructive/10 border-b shrink-0">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Stats ───────────────────────────────────────────────────────── */}
      {stats && !loading && <StatsBar stats={stats} />}

      {/* ── Filters ─────────────────────────────────────────────────────── */}
      <FilterBar
        filters={filters}
        municipalities={municipalities}
        parishes={parishes}
        onUpdate={updateFilter}
        onClear={clearFilters}
      />

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <CertificatesTable
            certificates={certs}
            importState={importState}
            onImport={importCert}
            onScrollNearBottom={certs.length < total ? loadMore : undefined}
          />
        )}
      </div>

      {/* ── Failed geocodes panel (persistent, from Supabase) ───────────── */}
      <FailedGeocodesPanel onCertGeocoded={updateCertCoords} />
    </div>
  );
}
