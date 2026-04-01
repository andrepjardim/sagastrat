import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X } from "lucide-react";
import { ENERGY_CLASSES } from "@/core/types";
import type { CertFilter } from "@/core/services";

interface FilterBarProps {
  filters: CertFilter;
  municipalities: string[];
  parishes: string[];
  onUpdate: (key: keyof CertFilter, value: CertFilter[keyof CertFilter]) => void;
  onClear: () => void;
}

const BOOL_FILTERS: { key: keyof CertFilter; label: string }[] = [
  { key: "not_imported", label: "Não importados" },
  { key: "not_geocoded", label: "Sem geocode" },
  { key: "geocode_failed", label: "Geocode falhado" },
];

export function FilterBar({ filters, municipalities, parishes, onUpdate, onClear }: FilterBarProps) {
  const hasFilters = Object.keys(filters).some((k) => filters[k as keyof CertFilter]);

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b bg-muted/30">
      {/* Municipality */}
      <Select
        value={filters.municipality ?? "all"}
        onValueChange={(v) => onUpdate("municipality", !v || v === "all" ? undefined : v)}
      >
        <SelectTrigger className="h-8 w-44 text-xs">
          <SelectValue placeholder="Concelho" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os concelhos</SelectItem>
          {municipalities.map((m) => (
            <SelectItem key={m} value={m}>{m}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Parish */}
      <Select
        value={filters.parish_name ?? "all"}
        onValueChange={(v) => onUpdate("parish_name", !v || v === "all" ? undefined : v)}
        disabled={!filters.municipality}
      >
        <SelectTrigger className="h-8 w-44 text-xs">
          <SelectValue placeholder="Freguesia" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as freguesias</SelectItem>
          {parishes.map((p) => (
            <SelectItem key={p} value={p}>{p}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Energy class */}
      <Select
        value={filters.energy_class ?? "all"}
        onValueChange={(v) => onUpdate("energy_class", !v || v === "all" ? undefined : v)}
      >
        <SelectTrigger className="h-8 w-32 text-xs">
          <SelectValue placeholder="Classe" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as classes</SelectItem>
          {ENERGY_CLASSES.map((c) => (
            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Boolean toggle pills */}
      {BOOL_FILTERS.map(({ key, label }) => {
        const active = Boolean(filters[key]);
        return (
          <button
            key={key}
            onClick={() => onUpdate(key, active ? undefined : true)}
            className={`h-8 rounded-full px-3 text-xs font-medium border transition-colors ${
              active
                ? "bg-primary text-primary-foreground border-primary"
                : "border-input bg-background hover:bg-accent"
            }`}
          >
            {label}
          </button>
        );
      })}

      {/* Clear */}
      {hasFilters && (
        <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={onClear}>
          <X className="h-3.5 w-3.5" />
          Limpar
        </Button>
      )}
    </div>
  );
}
