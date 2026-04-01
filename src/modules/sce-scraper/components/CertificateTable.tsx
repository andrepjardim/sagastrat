import type { CSSProperties } from "react";
import { useCallback } from "react";
import { List } from "react-window";
import { AutoSizer } from "react-virtualized-auto-sizer";
import type { ScrapedCertificate } from "../scrapeParser";

// Energy class color map (matches MIPA 1.0)
const ENERGY_COLORS: Record<string, string> = {
  "A+": "#00c96e", A: "#52d162", B: "#a3d954", "B-": "#c4e044",
  C: "#f5e642",  D: "#f5b942", E: "#f58c42",  F:  "#f55c42",
  G: "#d62b2b",
};

const COLUMNS = [
  { key: "certificate_number", label: "Nº Certificado",   width: 160 },
  { key: "energy_class",       label: "Classe",           width: 72  },
  { key: "address",            label: "Morada",           width: 280 },
  { key: "locality",           label: "Localidade",       width: 140 },
  { key: "parish_name",        label: "Freguesia",        width: 160 },
  { key: "municipality",       label: "Concelho",         width: 120 },
  { key: "issue_date",         label: "Emissão",          width: 100 },
  { key: "validity_date",      label: "Validade",         width: 100 },
  { key: "cert_status",        label: "Estado",           width: 100 },
] as const;

const ROW_HEIGHT = 40;
const HEADER_HEIGHT = 36;
const TOTAL_WIDTH = COLUMNS.reduce((s, c) => s + c.width, 0);

interface Props {
  certificates: ScrapedCertificate[];
}

export function CertificateTable({ certificates }: Props) {
  // react-window v2: row renderer via closure (no itemData)
  const RowComponent = useCallback(
    ({ index, style }: { index: number; style: CSSProperties; ariaAttributes?: unknown }) => {
      const cert = certificates[index];
      if (!cert) return null;
      const bg = index % 2 === 0 ? "bg-background" : "bg-muted/30";

      return (
        <div
          style={{ ...style, width: TOTAL_WIDTH }}
          className={`flex items-center border-b border-border text-xs ${bg}`}
        >
          {COLUMNS.map((col) => {
            const val = cert[col.key as keyof ScrapedCertificate];
            if (col.key === "energy_class") {
              const color = ENERGY_COLORS[val] ?? "#888";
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
                    {val}
                  </span>
                </div>
              );
            }
            return (
              <div
                key={col.key}
                style={{ width: col.width, flexShrink: 0 }}
                className="px-2 truncate text-muted-foreground"
                title={val}
              >
                {val === "N/D" ? (
                  <span className="text-muted-foreground/40">—</span>
                ) : (
                  val
                )}
              </div>
            );
          })}
        </div>
      );
    },
    [certificates],
  );

  if (certificates.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
        Nenhum certificado para mostrar.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border rounded-md overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center bg-muted border-b border-border text-xs font-medium text-muted-foreground shrink-0"
        style={{ height: HEADER_HEIGHT, width: TOTAL_WIDTH, minWidth: "100%" }}
      >
        {COLUMNS.map((col) => (
          <div
            key={col.key}
            style={{ width: col.width, flexShrink: 0 }}
            className="px-2 truncate"
          >
            {col.label}
          </div>
        ))}
      </div>

      {/* Virtualized rows — react-window v2 API */}
      <div className="flex-1 overflow-x-auto">
        <AutoSizer
          renderProp={({ height, width }) => (
            <List
              style={{ height: height ?? 400, width: Math.max(width ?? 0, TOTAL_WIDTH) }}
              rowCount={certificates.length}
              rowHeight={ROW_HEIGHT}
              rowComponent={RowComponent}
              rowProps={{}}
            />
          )}
        />
      </div>
    </div>
  );
}
