import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import type { ConsultantStat } from "@/core/services/dashboardService";

interface Props {
  data: ConsultantStat[];
  loading: boolean;
}

export function ConsultantStats({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
        <Users className="h-8 w-8 opacity-30" />
        <p className="text-sm">Nenhum consultor activo</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th className="text-left pb-2 pr-3 font-medium">Consultor</th>
            <th className="text-center pb-2 px-2 font-medium whitespace-nowrap">Zonas</th>
            <th className="text-center pb-2 px-2 font-medium whitespace-nowrap">Em prospecção</th>
            <th className="text-center pb-2 pl-2 font-medium whitespace-nowrap">Rotas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((c) => (
            <tr key={c.id} className="hover:bg-muted/30 transition-colors">
              <td className="py-2 pr-3 font-medium">{c.nome}</td>
              <td className="py-2 px-2 text-center tabular-nums">{c.zones_total}</td>
              <td className="py-2 px-2 text-center">
                {c.zones_active > 0 ? (
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {c.zones_active}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="py-2 pl-2 text-center tabular-nums">{c.routes_total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
