import { Loader2, StopCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ScrapeProgress } from "../hooks/useScraper";

interface Props {
  progress: ScrapeProgress | null;
  totalTargets: number;
  completedTargets: number;
  onCancel: () => void;
}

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

export function ScrapeProgress({ progress, totalTargets, completedTargets, onCancel }: Props) {
  const overallPct =
    totalTargets > 0
      ? Math.round((completedTargets / totalTargets) * 100)
      : 0;

  return (
    <div className="space-y-6 py-4">
      {/* Overall progress */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Progresso geral</span>
          <span className="font-medium">
            {completedTargets}/{totalTargets} pesquisas
          </span>
        </div>
        <ProgressBar value={completedTargets} max={totalTargets} />
      </div>

      {/* Current target */}
      {progress && (
        <div className="rounded-md border bg-muted/30 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {progress.target.municipalityLabel}
                {progress.target.parishValue && (
                  <span className="text-muted-foreground">
                    {" "}/ {progress.target.parishLabel}
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                Página {progress.currentPage} de {progress.totalPages}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <ProgressBar value={progress.currentPage} max={progress.totalPages} />
          </div>

          <p className="text-xs text-muted-foreground">
            {progress.certsFound} certificado{progress.certsFound !== 1 ? "s" : ""} encontrado{progress.certsFound !== 1 ? "s" : ""}
          </p>
        </div>
      )}

      <Button variant="outline" size="sm" onClick={onCancel} className="gap-2">
        <StopCircle className="h-4 w-4" />
        Cancelar
      </Button>
    </div>
  );
}
