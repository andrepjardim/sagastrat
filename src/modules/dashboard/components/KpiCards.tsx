import { Building2, Award, AlertTriangle, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardStats } from "@/core/services/dashboardService";

interface Props {
  stats: DashboardStats | null;
  loading: boolean;
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}

function KpiCard({ icon, label, value, sub, accent }: KpiCardProps) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className={`p-2 rounded-lg ${accent ?? "bg-primary/10"}`}>
            {icon}
          </div>
          <div className="text-right min-w-0">
            <p className="text-2xl font-bold tabular-nums leading-none">
              {value.toLocaleString()}
            </p>
            {sub && (
              <p className="text-xs text-muted-foreground mt-1 truncate">{sub}</p>
            )}
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-3">{label}</p>
      </CardContent>
    </Card>
  );
}

export function KpiCards({ stats, loading }: Props) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-4 space-y-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-4 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
      <KpiCard
        icon={<Building2 className="h-5 w-5 text-primary" />}
        label="Imóveis carregados"
        value={stats.total_properties}
        sub={
          stats.properties_no_geocode > 0
            ? `${stats.properties_no_geocode} sem geocode`
            : undefined
        }
        accent="bg-primary/10"
      />
      <KpiCard
        icon={<Award className="h-5 w-5 text-sky-600" />}
        label="Certificados SCE"
        value={stats.certs_total}
        sub={
          stats.certs_no_geocode > 0
            ? `${stats.certs_no_geocode} sem geocode`
            : undefined
        }
        accent="bg-sky-500/10"
      />
      <KpiCard
        icon={<Clock className="h-5 w-5 text-amber-600" />}
        label="A expirar (30 dias)"
        value={stats.certs_expiring_30}
        accent="bg-amber-500/10"
      />
      <KpiCard
        icon={<AlertTriangle className="h-5 w-5 text-destructive" />}
        label="Certificados expirados"
        value={stats.certs_expired}
        accent="bg-destructive/10"
      />
    </div>
  );
}
