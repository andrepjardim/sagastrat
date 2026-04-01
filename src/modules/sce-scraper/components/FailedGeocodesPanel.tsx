import { useEffect, useState } from "react";
import { AlertCircle, MapPin, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFailedGeocodeCertificates, type SceCertificate } from "@/core/services/sceService";
import { ManualPlacer } from "./ManualPlacer";

export function FailedGeocodesPanel() {
  const [certs, setCerts] = useState<SceCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [manualCert, setManualCert] = useState<SceCertificate | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await getFailedGeocodeCertificates();
      setCerts(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        A verificar certificados sem localização…
      </div>
    );
  }

  if (certs.length === 0) return null;

  return (
    <div className="space-y-3 pt-4 border-t">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
        <p className="text-sm font-medium">
          {certs.length} certificado{certs.length !== 1 ? "s" : ""} sem localização automática
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 ml-auto"
          onClick={load}
          title="Atualizar lista"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Estes certificados ficaram registados sem coordenadas. Podes localizá-los manualmente
        a qualquer momento — a lista persiste entre sessões.
      </p>
      <div className="border rounded-md divide-y max-h-72 overflow-y-auto">
        {certs.map((cert) => (
          <div
            key={cert.id}
            className="flex items-center justify-between px-3 py-2 text-xs gap-3"
          >
            <span className="truncate text-muted-foreground flex-1">
              {cert.address ?? cert.locality ?? cert.parish_name ?? cert.certificate_number}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-xs px-2 shrink-0"
              onClick={() => setManualCert(cert)}
            >
              <MapPin className="h-3 w-3 mr-1" />
              Localizar
            </Button>
          </div>
        ))}
      </div>

      {manualCert && (
        <ManualPlacer
          cert={manualCert}
          onSaved={(id) => {
            setCerts((prev) => prev.filter((c) => c.id !== id));
            setManualCert(null);
          }}
          onClose={() => setManualCert(null)}
        />
      )}
    </div>
  );
}
