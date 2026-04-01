import { useEffect, useState, useCallback, useRef } from "react";
import { AlertTriangle, MapPin, RefreshCw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCertificates, type SceCertificate } from "@/core/services/sceService";
import { ManualPlacer } from "./ManualPlacer";

const PAGE_SIZE = 50;

interface FailedGeocodesPanelProps {
  /** Called when a cert is successfully geocoded — lets the parent update the main list */
  onCertGeocoded: (id: string, lat: number, lng: number) => void;
}

export function FailedGeocodesPanel({ onCertGeocoded }: FailedGeocodesPanelProps) {
  const [certs, setCerts] = useState<SceCertificate[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [manualCert, setManualCert] = useState<SceCertificate | null>(null);

  const loadPage = useCallback(async (p: number, append: boolean) => {
    const { data, total: t, hasMore: hm } = await getCertificates(
      { geocode_failed: true },
      p,
      PAGE_SIZE,
    );
    if (append) {
      setCerts((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...data.filter((c) => !seen.has(c.id))];
      });
    } else {
      setCerts(data);
    }
    setTotal(t);
    setHasMore(hm);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setPage(0);
    try {
      await loadPage(0, false);
    } finally {
      setLoading(false);
    }
  }, [loadPage]);

  useEffect(() => { void reload(); }, [reload]);

  function handleScroll(e: React.UIEvent<HTMLDivElement>) {
    if (!hasMore || loadingMoreRef.current) return;
    const el = e.currentTarget;
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 120;
    if (nearBottom) {
      loadingMoreRef.current = true;
      setLoadingMore(true);
      const nextPage = page + 1;
      setPage(nextPage);
      loadPage(nextPage, true).finally(() => {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      });
    }
  }

  function handleSaved(id: string, lat: number, lng: number) {
    setCerts((prev) => prev.filter((c) => c.id !== id));
    setTotal((t) => Math.max(0, t - 1));
    setManualCert(null);
    onCertGeocoded(id, lat, lng);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground border-t">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        A verificar geocodificações falhadas…
      </div>
    );
  }

  if (total === 0) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground border-t">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        Sem certificados com geocodificação falhada.
      </div>
    );
  }

  return (
    <div className="border-t shrink-0 flex flex-col" style={{ maxHeight: "40%" }}>
      {/* Panel header */}
      <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-950/20 border-b shrink-0">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
        <p className="text-sm font-medium flex-1">
          {total} certificado{total !== 1 ? "s" : ""} sem localização automática
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={reload}
          title="Recarregar lista"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      <p className="px-4 py-1.5 text-xs text-muted-foreground shrink-0">
        Clica em <strong>Localizar</strong> para colocar manualmente no mapa.
        A lista persiste entre sessões.
      </p>

      {/* Scrollable list — infinite scroll on scroll down */}
      <div className="overflow-y-auto flex-1 divide-y" onScroll={handleScroll}>
        {certs.map((cert) => (
          <div
            key={cert.id}
            className="flex items-center gap-3 px-4 py-2 text-xs hover:bg-muted/50"
          >
            <div className="flex-1 min-w-0 space-y-0.5">
              <p className="truncate font-medium">
                {cert.address ?? cert.locality ?? cert.parish_name ?? cert.certificate_number}
              </p>
              <p className="truncate text-muted-foreground">
                {[cert.parish_name, cert.municipality].filter(Boolean).join(" · ")}
                {cert.certificate_number && (
                  <span className="ml-1.5 opacity-60">#{cert.certificate_number}</span>
                )}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs px-2 shrink-0 gap-1"
              onClick={() => setManualCert(cert)}
            >
              <MapPin className="h-3 w-3" />
              Localizar
            </Button>
          </div>
        ))}

        {loadingMore && (
          <div className="flex justify-center py-3">
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>

      {manualCert && (
        <ManualPlacer
          cert={manualCert}
          onSaved={handleSaved}
          onClose={() => setManualCert(null)}
        />
      )}
    </div>
  );
}
