import type { CSSProperties } from "react";
import { useCallback } from "react";
import { List } from "react-window";
import { AutoSizer } from "react-virtualized-auto-sizer";
import { MapPin, CheckCircle2, AlertTriangle, Loader2, ExternalLink } from "lucide-react";
import type { SceCertificate } from "@/core/services";

const ENERGY_COLORS: Record<string, string> = {
  "A+": "#00c96e", A: "#52d162", B: "#a3d954", "B-": "#c4e044",
  C: "#f5e642", D: "#f5b942", E: "#f58c42", F: "#f55c42",
  G: "#d62b2b",
};

const COLUMNS = [
  { key: "certificate_number", label: "Nº Certificado", width: 150 },
  { key: "energy_class",       label: "Classe",         width: 68  },
  { key: "address",            label: "Morada",         width: 250 },
  { key: "locality",           label: "Localidade",     width: 130 },
  { key: "parish_name",        label: "Freguesia",      width: 150 },
  { key: "municipality",       label: "Concelho",       width: 110 },
  { key: "issue_date",         label: "Emissão",        width: 90  },
  { key: "cert_status",        label: "Estado",         width: 90  },
  { key: "_geocoded",          label: "Geo",            width: 46  },
  { key: "_imported",          label: "Imp",            width: 46  },
  { key: "_actions",           label: "",               width: 90  },
] as const;

const ROW_HEIGHT = 40;
const HEADER_HEIGHT = 36;
const TOTAL_WIDTH = COLUMNS.reduce((s, c) => s + c.width, 0);

interface CertificatesTableProps {
  certificates: SceCertificate[];
  importState: Record<string, "loading" | "done" | "error">;
  onImport: (cert: SceCertificate) => void;
  onScrollNearBottom?: () => void;
}

export function CertificatesTable({
  certificates,
  importState,
  onImport,
  onScrollNearBottom,
}: CertificatesTableProps) {
  const RowComponent = useCallback(
    ({ index, style }: { index: number; style: CSSProperties; ariaAttributes?: unknown }) => {
      const cert = certificates[index];
      if (!cert) return null;
      const bg = index % 2 === 0 ? "bg-background" : "bg-muted/30";
      const iState = importState[cert.id];

      return (
        <div
          style={{ ...style, width: TOTAL_WIDTH }}
          className={`flex items-center border-b border-border text-xs ${bg}`}
        >
          {COLUMNS.map((col) => {
            // Virtual columns
            if (col.key === "_geocoded") {
              const hasCoords = cert.lat !== null;
              const failed = cert.geocode_failed;
              return (
                <div key="_geocoded" style={{ width: col.width, flexShrink: 0 }} className="flex justify-center">
                  {failed ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                  ) : hasCoords ? (
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground/30" />
                  )}
                </div>
              );
            }

            if (col.key === "_imported") {
              const imported = cert.imported_at !== null || iState === "done";
              return (
                <div key="_imported" style={{ width: col.width, flexShrink: 0 }} className="flex justify-center">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${imported ? "text-primary" : "text-muted-foreground/30"}`}
                  />
                </div>
              );
            }

            if (col.key === "_actions") {
              const isImported = cert.imported_at !== null || iState === "done";
              if (isImported) return <div key="_actions" style={{ width: col.width, flexShrink: 0 }} />;
              return (
                <div key="_actions" style={{ width: col.width, flexShrink: 0 }} className="flex items-center px-1">
                  <button
                    disabled={iState === "loading"}
                    onClick={() => onImport(cert)}
                    className="flex items-center gap-1 text-xs text-primary hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {iState === "loading" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <ExternalLink className="h-3 w-3" />
                    )}
                    {iState === "error" ? "Erro" : "Importar"}
                  </button>
                </div>
              );
            }

            // Regular data columns
            const val = cert[col.key as keyof SceCertificate];
            const strVal = val != null ? String(val) : "";

            if (col.key === "energy_class") {
              const color = ENERGY_COLORS[strVal] ?? "#888";
              return (
                <div
                  key={col.key}
                  style={{ width: col.width, flexShrink: 0 }}
                  className="flex items-center justify-center px-1"
                >
                  <span
                    className="rounded px-1.5 py-0.5 text-white font-bold text-xs"
                    style={{ backgroundColor: color }}
                  >
                    {strVal || "—"}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={col.key as string}
                style={{ width: col.width, flexShrink: 0 }}
                className="px-2 truncate text-muted-foreground"
                title={strVal}
              >
                {strVal || <span className="opacity-30">—</span>}
              </div>
            );
          })}
        </div>
      );
    },
    [certificates, importState, onImport],
  );

  if (certificates.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        Nenhum certificado encontrado.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border-t overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center bg-muted border-b text-xs font-medium text-muted-foreground shrink-0"
        style={{ height: HEADER_HEIGHT, width: TOTAL_WIDTH, minWidth: "100%" }}
      >
        {COLUMNS.map((col) => (
          <div
            key={col.key as string}
            style={{ width: col.width, flexShrink: 0 }}
            className="px-2 truncate"
          >
            {col.label}
          </div>
        ))}
      </div>

      {/* Virtualized rows */}
      <div className="flex-1 overflow-x-auto">
        <AutoSizer
          renderProp={({ height, width }) => (
            <List
              style={{ height: height ?? 400, width: Math.max(width ?? 0, TOTAL_WIDTH) }}
              rowCount={certificates.length}
              rowHeight={ROW_HEIGHT}
              rowComponent={RowComponent}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rowProps={{} as any}
              onScroll={(e: React.UIEvent<HTMLDivElement>) => {
                if (!onScrollNearBottom) return;
                const el = e.currentTarget;
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - ROW_HEIGHT * 5) {
                  onScrollNearBottom();
                }
              }}
            />
          )}
        />
      </div>
    </div>
  );
}
