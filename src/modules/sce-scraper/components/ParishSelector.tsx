import { useState } from "react";
import { Plus, X, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ScrapeTarget } from "../hooks/useScraper";
import type { SceSelectOption } from "../scrapeParser";

interface Props {
  municipalities: SceSelectOption[];
  parishes: SceSelectOption[];
  targets: ScrapeTarget[];
  onAdd: (t: ScrapeTarget) => void;
  onRemove: (i: number) => void;
}

export function ParishSelector({ municipalities, parishes, targets, onAdd, onRemove }: Props) {
  const [selectedMunicipality, setSelectedMunicipality] = useState<SceSelectOption | null>(null);
  const [selectedParish, setSelectedParish] = useState<SceSelectOption | null>(null);

  const filteredParishes = selectedMunicipality
    ? parishes.filter((p) =>
        // SCE often namespaces parish values with municipality prefix
        p.value.startsWith(selectedMunicipality.value) || parishes.length < 60,
      )
    : parishes;

  function handleAdd() {
    if (!selectedMunicipality) return;
    onAdd({
      municipalityValue: selectedMunicipality.value,
      municipalityLabel: selectedMunicipality.label,
      parishValue: selectedParish?.value ?? "",
      parishLabel: selectedParish?.label ?? "Todas as freguesias",
    });
    setSelectedParish(null);
  }

  if (municipalities.length === 0) {
    return (
      <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md p-3">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>
          Sem dropdowns de município — o SCE pode ter alterado o HTML. Verifica a consola e
          ajusta os IDs em <code>parseInitPage()</code>.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selector row */}
      <div className="flex gap-2 flex-wrap">
        <select
          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring min-w-[200px]"
          value={selectedMunicipality?.value ?? ""}
          onChange={(e) => {
            const opt = municipalities.find((m) => m.value === e.target.value) ?? null;
            setSelectedMunicipality(opt);
            setSelectedParish(null);
          }}
        >
          <option value="">Selecionar concelho…</option>
          {municipalities.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring min-w-[200px]"
          value={selectedParish?.value ?? ""}
          onChange={(e) => {
            const opt = filteredParishes.find((p) => p.value === e.target.value) ?? null;
            setSelectedParish(opt);
          }}
          disabled={!selectedMunicipality}
        >
          <option value="">Todas as freguesias</option>
          {filteredParishes.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        <Button
          size="sm"
          onClick={handleAdd}
          disabled={!selectedMunicipality}
        >
          <Plus className="h-4 w-4 mr-1" />
          Adicionar
        </Button>
      </div>

      {/* Selected targets list */}
      {targets.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground font-medium">
            Pesquisas selecionadas ({targets.length}):
          </p>
          <div className="flex flex-wrap gap-2">
            {targets.map((t, i) => (
              <Badge
                key={i}
                variant="secondary"
                className="flex items-center gap-1 pl-2 pr-1 py-1"
              >
                <span>
                  {t.municipalityLabel}
                  {t.parishValue && ` / ${t.parishLabel}`}
                </span>
                <button
                  onClick={() => onRemove(i)}
                  className="ml-1 rounded-full hover:bg-muted-foreground/20 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
