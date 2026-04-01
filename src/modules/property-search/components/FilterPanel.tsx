import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  PROPERTY_TYPES,
  PROPERTY_STATUSES,
  PIPELINE_STAGES,
  ENERGY_CLASSES,
} from "@/core/types";
import type { PropertyFilters, Parish } from "@/core/types";

interface FilterPanelProps {
  filters: PropertyFilters;
  parishes: Parish[];
  onUpdate: (patch: Partial<PropertyFilters>) => void;
  onClear: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function FilterPanel({
  filters,
  parishes,
  onUpdate,
  onClear,
  collapsed,
  onToggleCollapse,
}: FilterPanelProps) {
  if (collapsed) {
    return (
      <aside className="w-10 shrink-0 flex flex-col items-center py-3 gap-3 border-r bg-background">
        <button
          onClick={onToggleCollapse}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Expandir filtros"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={onToggleCollapse}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Filtros"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="w-64 shrink-0 flex flex-col gap-4 p-4 border-r overflow-y-auto">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-sm">Filtros</h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onClear}>
            Limpar
          </Button>
          <button
            onClick={onToggleCollapse}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
            title="Encolher filtros"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="search" className="text-xs">Pesquisa</Label>
        <Input
          id="search"
          placeholder="Título, morada, ref…"
          value={filters.search ?? ""}
          onChange={(e) =>
            onUpdate({ search: e.target.value || undefined })
          }
        />
      </div>

      <Separator />

      <div className="space-y-1">
        <Label className="text-xs">Freguesia</Label>
        <Select
          value={filters.parish_id ?? "all"}
          onValueChange={(v) =>
            onUpdate({ parish_id: v && v !== "all" ? v : undefined })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Todas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {parishes.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Tipo</Label>
        <Select
          value={filters.type ?? "all"}
          onValueChange={(v) =>
            onUpdate({ type: v && v !== "all" ? (v as PropertyFilters["type"]) : undefined })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {PROPERTY_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Estado</Label>
        <Select
          value={filters.status ?? "all"}
          onValueChange={(v) =>
            onUpdate({ status: v && v !== "all" ? (v as PropertyFilters["status"]) : undefined })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {PROPERTY_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Pipeline</Label>
        <Select
          value={filters.pipeline ?? "all"}
          onValueChange={(v) =>
            onUpdate({ pipeline: v && v !== "all" ? (v as PropertyFilters["pipeline"]) : undefined })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {PIPELINE_STAGES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Classe Energética</Label>
        <Select
          value={filters.energy_class ?? "all"}
          onValueChange={(v) =>
            onUpdate({
              energy_class: v && v !== "all" ? (v as PropertyFilters["energy_class"]) : undefined,
            })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Todas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {ENERGY_CLASSES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label className="text-xs">Preço (€)</Label>
        <div className="flex gap-2">
          <Input
            type="number"
            placeholder="Mín"
            min={0}
            value={filters.priceMin ?? ""}
            onChange={(e) =>
              onUpdate({
                priceMin: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
          <Input
            type="number"
            placeholder="Máx"
            min={0}
            value={filters.priceMax ?? ""}
            onChange={(e) =>
              onUpdate({
                priceMax: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">Área (m²)</Label>
        <div className="flex gap-2">
          <Input
            type="number"
            placeholder="Mín"
            min={0}
            value={filters.areaMin ?? ""}
            onChange={(e) =>
              onUpdate({
                areaMin: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
          <Input
            type="number"
            placeholder="Máx"
            min={0}
            value={filters.areaMax ?? ""}
            onChange={(e) =>
              onUpdate({
                areaMax: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </div>
      </div>
    </aside>
  );
}
