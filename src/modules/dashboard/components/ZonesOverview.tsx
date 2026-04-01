import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ZONE_STATUSES } from "@/core/types/zone.types";
import type { ZoneRow } from "@/core/services/dashboardService";

interface Props {
  data: ZoneRow[];
  loading: boolean;
}

function statusLabel(s: string): string {
  return ZONE_STATUSES.find((z) => z.value === s)?.label ?? s;
}

function statusColor(s: string): string {
  return ZONE_STATUSES.find((z) => z.value === s)?.color ?? "#888";
}

export function ZonesOverview({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return (
      <p className="text-sm text-muted-foreground text-center py-6">
        Nenhuma zona criada
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th className="text-left pb-2 pr-3 font-medium">Zona</th>
            <th className="text-left pb-2 px-2 font-medium">Estado</th>
            <th className="text-left pb-2 px-2 font-medium">Consultor</th>
            <th className="text-center pb-2 pl-2 font-medium">Rotas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((z) => (
            <tr key={z.id} className="hover:bg-muted/30 transition-colors">
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: z.color }}
                  />
                  <span className="font-medium truncate max-w-[140px]">{z.name}</span>
                </div>
              </td>
              <td className="py-2 px-2">
                <Badge
                  variant="outline"
                  className="text-xs"
                  style={{ borderColor: statusColor(z.status), color: statusColor(z.status) }}
                >
                  {statusLabel(z.status)}
                </Badge>
              </td>
              <td className="py-2 px-2 text-muted-foreground truncate max-w-[120px]">
                {z.consultant_nome ?? "—"}
              </td>
              <td className="py-2 pl-2 text-center tabular-nums">{z.routes_total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
