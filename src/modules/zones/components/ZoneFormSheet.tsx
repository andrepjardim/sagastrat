import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ZONE_STATUSES, ZONE_COLORS } from "@/core/types";
import type { Zone, ZoneInsert, ZoneUpdate, Consultant } from "@/core/types";

interface ZoneFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // If editing an existing zone, pass it. If creating, pass geojson instead.
  zone?: Zone | null;
  pendingGeojson?: object | null;
  consultants: Consultant[];
  onSave: (data: ZoneInsert | ZoneUpdate) => Promise<void>;
  onCancel?: () => void;
}

interface FormState {
  name: string;
  color: string;
  status: string;
  consultant_id: string;
}

const EMPTY: FormState = {
  name: "",
  color: ZONE_COLORS[0],
  status: "por_prospectar",
  consultant_id: "",
};

export function ZoneFormSheet({
  open,
  onOpenChange,
  zone,
  pendingGeojson,
  consultants,
  onSave,
  onCancel,
}: ZoneFormSheetProps) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (zone) {
      setForm({
        name: zone.name,
        color: zone.color,
        status: zone.status,
        consultant_id: zone.consultant_id ?? "",
      });
    } else {
      setForm(EMPTY);
    }
    setError(null);
  }, [zone, open]);

  function set<K extends keyof FormState>(key: K, val: FormState[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        color: form.color,
        status: form.status,
        consultant_id: form.consultant_id || null,
        ...(pendingGeojson ? { geojson: pendingGeojson } : {}),
      };
      await onSave(payload as ZoneInsert | ZoneUpdate);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar");
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    onCancel?.();
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleCancel(); else onOpenChange(v); }}>
      <SheetContent side="right" className="w-80">
        <SheetHeader>
          <SheetTitle>{zone ? "Editar Zona" : "Nova Zona"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Name */}
          <div className="space-y-1">
            <Label htmlFor="zone-name">Nome *</Label>
            <Input
              id="zone-name"
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Funchal Centro"
            />
          </div>

          {/* Color */}
          <div className="space-y-1">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-2">
              {ZONE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`h-7 w-7 rounded-full border-2 transition-all ${
                    form.color === c
                      ? "border-foreground scale-110"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => set("color", c)}
                />
              ))}
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1">
            <Label>Estado</Label>
            <Select
              value={form.status}
              onValueChange={(v) => { if (v) set("status", v); }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ZONE_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Consultant */}
          <div className="space-y-1">
            <Label>Consultor</Label>
            <Select
              value={form.consultant_id || "none"}
              onValueChange={(v) => set("consultant_id", !v || v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sem consultor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem consultor</SelectItem>
                {consultants.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? "A guardar…" : "Guardar"}
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancelar
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
