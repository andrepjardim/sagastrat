import { MapPin, CheckCircle2, AlertTriangle, FileText } from "lucide-react";
import type { CertificateStats } from "@/core/services";

function pct(n: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((n / total) * 100)}%`;
}

interface StatsBarProps {
  stats: CertificateStats;
}

export function StatsBar({ stats }: StatsBarProps) {
  return (
    <div className="flex flex-wrap gap-4 px-4 py-2 border-b bg-background text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <FileText className="h-3.5 w-3.5" />
        <strong className="text-foreground">{stats.total.toLocaleString()}</strong>
        certificados
      </span>

      <span className="flex items-center gap-1.5">
        <MapPin className="h-3.5 w-3.5 text-emerald-600" />
        <strong className="text-foreground">{stats.geocoded.toLocaleString()}</strong>
        geocodificados ({pct(stats.geocoded, stats.total)})
      </span>

      {stats.pending_geocode > 0 && (
        <span className="flex items-center gap-1.5 text-amber-600">
          <MapPin className="h-3.5 w-3.5" />
          <strong>{stats.pending_geocode.toLocaleString()}</strong>
          pendentes de geocode
        </span>
      )}

      {stats.geocode_failed > 0 && (
        <span className="flex items-center gap-1.5 text-destructive">
          <AlertTriangle className="h-3.5 w-3.5" />
          <strong>{stats.geocode_failed.toLocaleString()}</strong>
          geocode falhado
        </span>
      )}

      <span className="flex items-center gap-1.5">
        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
        <strong className="text-foreground">{stats.imported.toLocaleString()}</strong>
        importados ({pct(stats.imported, stats.total)})
      </span>
    </div>
  );
}
