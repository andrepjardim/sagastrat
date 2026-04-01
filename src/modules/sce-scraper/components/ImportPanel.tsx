import { useState } from "react";
import { CheckCircle2, Loader2, MapPin, Upload, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/core/store";
import {
  insertCertificates,
  getAllNonGeocodedCertificates,
  getAllNotImportedCertificates,
  importCertAsProperty,
  type SceCertificate,
} from "@/core/services/sceService";
import type { ScrapedCertificate } from "../scrapeParser";
import { useGeocoder } from "../hooks/useGeocoder";
import { ManualPlacer } from "./ManualPlacer";

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
      <div
        className="h-2 rounded-full bg-primary transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

type ImportPhase = "idle" | "saving" | "geocoding" | "importing" | "done";

interface Props {
  certificates: ScrapedCertificate[];
  onDone: () => void;
}

export function ImportPanel({ certificates, onDone }: Props) {
  const currentUser = useAppStore((s) => s.currentUser);
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [insertResult, setInsertResult] = useState<{ inserted: number; skipped: number } | null>(null);
  const [importedCount, setImportedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [createProperties, setCreateProperties] = useState(false);
  const [manualCert, setManualCert] = useState<SceCertificate | null>(null);

  const {
    geocoding,
    geocodedCount,
    failedCount,
    failedCerts,
    total: geocodeTotal,
    startGeocoding,
    cancelGeocoding,
    removeFailedCert,
  } = useGeocoder();

  function buildRows() {
    return certificates.map((c) => ({
      certificate_number: c.certificate_number,
      energy_class:       c.energy_class === "N/D" ? null : c.energy_class,
      document_type:      c.document_type === "N/D" ? null : c.document_type,
      address:            c.address === "N/D" ? null : c.address,
      locality:           c.locality === "N/D" ? null : c.locality,
      parish_name:        c.parish_name === "N/D" ? null : c.parish_name,
      municipality:       c.municipality === "N/D" ? null : c.municipality,
      issue_date:         c.issue_date === "N/D" ? null : c.issue_date,
      validity_date:      c.validity_date === "N/D" ? null : c.validity_date,
      expert_number:      c.expert_number === "N/D" ? null : c.expert_number,
      conservatory:       c.conservatory === "N/D" ? null : c.conservatory,
      property_number:    c.property_number === "N/D" ? null : c.property_number,
      matricial_article:  c.matricial_article === "N/D" ? null : c.matricial_article,
      fraction:           c.fraction === "N/D" ? null : c.fraction,
      cert_status:        c.cert_status === "N/D" ? null : c.cert_status,
    }));
  }

  async function runImportProperties(certs: SceCertificate[]) {
    let count = 0;
    for (const cert of certs) {
      try {
        await importCertAsProperty(cert);
        count++;
        setImportedCount(count);
      } catch {
        // best effort
      }
    }
  }

  /** Save to Supabase → geocode all → optionally create property drafts → done */
  async function handleSaveAndGeocode() {
    if (!currentUser) return;
    setError(null);
    setPhase("saving");
    try {
      const result = await insertCertificates(buildRows(), currentUser.id);
      setInsertResult(result);

      // Fetch ALL non-geocoded certs (paginated — may be > 50)
      const allCerts = await getAllNonGeocodedCertificates();

      setPhase("geocoding");
      await startGeocoding(allCerts);

      if (createProperties) {
        setPhase("importing");
        // Re-fetch certs from DB so lat/lng updated by geocoding are included
        const certsToImport = await getAllNotImportedCertificates();
        await runImportProperties(certsToImport);
      }
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("idle");
    }
  }

  /** Save to Supabase only, no geocoding */
  async function handleSaveOnly() {
    if (!currentUser) return;
    setError(null);
    setPhase("saving");
    try {
      const result = await insertCertificates(buildRows(), currentUser.id);
      setInsertResult(result);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("idle");
    }
  }

  // ── geocoding phase ───────────────────────────────────────────────────────────

  if (phase === "geocoding") {
    return (
      <div className="space-y-4 py-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary shrink-0" />
          <p className="text-sm font-medium">Geocodificando via Nominatim (1 req/s)…</p>
        </div>
        <div className="space-y-2">
          <ProgressBar value={geocodedCount + failedCount} max={geocodeTotal} />
          <p className="text-xs text-muted-foreground">
            {geocodedCount + failedCount} / {geocodeTotal}
            {failedCount > 0 && ` · ${failedCount} sem resultado`}
          </p>
        </div>
        {geocoding && (
          <Button variant="outline" size="sm" onClick={cancelGeocoding}>
            Saltar restantes
          </Button>
        )}
      </div>
    );
  }

  // ── saving / importing spinner ────────────────────────────────────────────────

  if (phase === "saving" || phase === "importing") {
    return (
      <div className="flex items-center gap-3 py-8">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          {phase === "saving"
            ? "A guardar certificados…"
            : `A criar imóveis… ${importedCount}`}
        </p>
      </div>
    );
  }

  // ── done ──────────────────────────────────────────────────────────────────────

  if (phase === "done") {
    return (
      <div className="space-y-5 py-4">
        {/* Summary */}
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-8 w-8 text-green-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Importação concluída</p>
            {insertResult && (
              <p className="text-sm text-muted-foreground mt-0.5">
                {insertResult.inserted} novos · {insertResult.skipped} já existiam
                {geocodedCount > 0 && ` · ${geocodedCount} geocodificados`}
                {failedCount > 0 && ` · ${failedCount} sem coordenadas`}
                {importedCount > 0 && ` · ${importedCount} imóveis criados`}
              </p>
            )}
          </div>
        </div>

        {/* Failed geocoding — manual placement list */}
        {failedCerts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              <p className="text-sm font-medium">
                {failedCerts.length} certificado{failedCerts.length !== 1 ? "s" : ""} sem
                localização automática
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Clica em <strong>Localizar</strong> para colocar manualmente no mapa.
            </p>
            <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
              {failedCerts.map((cert) => (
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
          </div>
        )}

        <Button onClick={onDone}>Fechar</Button>

        {/* Manual placement sheet */}
        {manualCert && (
          <ManualPlacer
            cert={manualCert}
            onSaved={(id) => {
              removeFailedCert(id);
              setManualCert(null);
            }}
            onClose={() => setManualCert(null)}
          />
        )}
      </div>
    );
  }

  // ── idle — summary + buttons ──────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <div className="rounded-md border bg-muted/30 p-4 space-y-1 text-sm">
        <p>
          <span className="font-semibold">{certificates.length}</span> certificados
          prontos para importar
        </p>
        {certificates.filter((c) => c.energy_class && c.energy_class !== "N/D").length > 0 && (
          <p className="text-muted-foreground">
            Classe energética disponível em{" "}
            {certificates.filter((c) => c.energy_class && c.energy_class !== "N/D").length}{" "}
            certificados
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          id="create-props"
          type="checkbox"
          checked={createProperties}
          onChange={(e) => setCreateProperties(e.target.checked)}
          className="h-4 w-4 rounded border-input"
        />
        <label htmlFor="create-props" className="text-sm cursor-pointer">
          Criar rascunhos de imóveis a partir dos certificados (editáveis em Imóveis)
        </label>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button onClick={handleSaveAndGeocode} className="gap-2">
          <Upload className="h-4 w-4" />
          Guardar em Supabase e Geocodificar
        </Button>
        <Button variant="outline" onClick={handleSaveOnly}>
          Guardar sem geocodificar
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Os certificados são guardados na tabela <code>sce_certificates</code>. Duplicados
        (mesmo nº de certificado) são ignorados.
      </p>
    </div>
  );
}
