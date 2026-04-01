import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import type { PipelineCount } from "@/core/services/dashboardService";

interface Props {
  data: PipelineCount[];
  loading: boolean;
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; payload: PipelineCount }>;
}

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      <span
        className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle"
        style={{ background: d.color }}
      />
      <strong>{d.label}</strong>: {d.count.toLocaleString()}
    </div>
  );
}

export function LeadgenFunnel({ data, loading }: Props) {
  if (loading) {
    return <Skeleton className="h-56 w-full" />;
  }

  const total = data.reduce((s, d) => s + d.count, 0);

  if (total === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        Sem imóveis carregados
      </p>
    );
  }

  // Show stages in funnel order (skip "perdido" / "nao_angariavel" from funnel display)
  const funnelStages = ["prospecto", "contactado", "reuniao", "negociacao", "angariado"];
  const funnelData = funnelStages
    .map((s) => data.find((d) => d.stage === s))
    .filter(Boolean) as PipelineCount[];

  return (
    <div className="space-y-1">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart
          layout="vertical"
          data={funnelData}
          margin={{ top: 4, right: 48, left: 8, bottom: 0 }}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={110}
            tick={{ fontSize: 12 }}
            className="text-muted-foreground"
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted))" }} />
          <Bar dataKey="count" radius={[0, 3, 3, 0]} maxBarSize={28}>
            {funnelData.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
            <LabelList
              dataKey="count"
              position="right"
              style={{ fontSize: 12, fill: "hsl(var(--foreground))" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Lost / non-targetable row */}
      <div className="flex gap-4 px-2 pt-1">
        {data
          .filter((d) => d.stage === "perdido" || d.stage === "nao_angariavel")
          .map((d) => (
            <span key={d.stage} className="text-xs text-muted-foreground">
              <span
                className="inline-block w-2 h-2 rounded-sm mr-1 align-middle"
                style={{ background: d.color }}
              />
              {d.label}: {d.count}
            </span>
          ))}
      </div>
    </div>
  );
}
