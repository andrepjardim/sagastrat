import { LayoutDashboard, RefreshCw, AlertCircle, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "./hooks/useDashboard";
import { KpiCards } from "./components/KpiCards";
import { EnergyClassChart } from "./components/EnergyClassChart";
import { LeadgenFunnel } from "./components/LeadgenFunnel";
import { ConsultantStats } from "./components/ConsultantStats";
import { AlertsPanel } from "./components/AlertsPanel";
import { ZonesOverview } from "./components/ZonesOverview";

// ── helpers ───────────────────────────────────────────────────────────────────

function formatLastRefreshed(date: Date | null): string {
  if (!date) return "";
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "agora mesmo";
  if (mins === 1) return "há 1 min";
  return `há ${mins} min`;
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
      <div className="px-4 py-3 border-b">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DashboardModule() {
  const {
    stats,
    alerts,
    consultantStats,
    zonesOverview,
    loading,
    refreshing,
    error,
    lastRefreshed,
    refresh,
  } = useDashboard();

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-background shrink-0">
        <div className="flex items-center gap-2.5">
          <LayoutDashboard className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-base font-semibold leading-none">Dashboard</h1>
            {lastRefreshed && (
              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                <Wifi className="h-3 w-3 text-green-500" />
                Actualizado {formatLastRefreshed(lastRefreshed)}
              </p>
            )}
          </div>
        </div>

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

      {/* ── Error ────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-2.5 text-sm text-destructive bg-destructive/10 border-b shrink-0">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Body ─────────────────────────────────────────────────────── */}
      <div className="flex-1 p-4 space-y-4">
        {/* KPI row */}
        <KpiCards stats={stats} loading={loading} />

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Section title="Certificados por Classe Energética">
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <EnergyClassChart
                data={stats?.energy_counts ?? []}
                loading={false}
              />
            )}
          </Section>

          <Section title="Funil de Prospecção">
            <LeadgenFunnel
              data={stats?.pipeline_counts ?? []}
              loading={loading}
            />
          </Section>
        </div>

        {/* Alerts + Consultant stats row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Section title="Alertas">
            <AlertsPanel data={alerts} loading={loading} />
          </Section>

          <Section title="Consultores">
            <ConsultantStats data={consultantStats} loading={loading} />
          </Section>
        </div>

        {/* Zones overview */}
        <Section title="Zonas de Prospecção">
          <ZonesOverview data={zonesOverview} loading={loading} />
        </Section>
      </div>
    </div>
  );
}
