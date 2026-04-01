import { useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, ChevronDown, ChevronRight, MapPin } from "lucide-react";
import type { Route, RouteInsert, RouteUpdate, Consultant, Waypoint } from "@/core/types";

interface RouteEditorProps {
  zoneId: string;
  routes: Route[];
  consultants: Consultant[];
  onCreateRoute: (data: RouteInsert) => Promise<void>;
  onUpdateRoute: (id: string, data: RouteUpdate) => Promise<void>;
  onDeleteRoute: (id: string) => Promise<void>;
}

interface NewRouteForm {
  name: string;
  consultant_id: string;
  scheduled_date: string;
}

const EMPTY_FORM: NewRouteForm = {
  name: "",
  consultant_id: "",
  scheduled_date: "",
};

export function RouteEditor({
  zoneId,
  routes,
  consultants,
  onCreateRoute,
  onUpdateRoute,
  onDeleteRoute,
}: RouteEditorProps) {
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<NewRouteForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [expandedRouteId, setExpandedRouteId] = useState<string | null>(null);
  const [newWaypoint, setNewWaypoint] = useState<{ lat: string; lng: string; label: string }>({
    lat: "",
    lng: "",
    label: "",
  });

  function setField<K extends keyof NewRouteForm>(k: K, v: NewRouteForm[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onCreateRoute({
        zone_id: zoneId,
        name: form.name.trim(),
        consultant_id: form.consultant_id || null,
        scheduled_date: form.scheduled_date || null,
        waypoints: [],
      });
      setForm(EMPTY_FORM);
      setCreating(false);
    } finally {
      setSaving(false);
    }
  }

  async function addWaypoint(route: Route) {
    const lat = parseFloat(newWaypoint.lat);
    const lng = parseFloat(newWaypoint.lng);
    if (isNaN(lat) || isNaN(lng)) return;

    const current = ((route.waypoints as unknown) as Waypoint[]) ?? [];
    const wp: Waypoint = { lat, lng, label: newWaypoint.label || undefined };
    await onUpdateRoute(route.id, { waypoints: [...current, wp] as unknown as import("@/core/types").Json[] });
    setNewWaypoint({ lat: "", lng: "", label: "" });
  }

  async function removeWaypoint(route: Route, index: number) {
    const current = ((route.waypoints as unknown) as Waypoint[]) ?? [];
    await onUpdateRoute(route.id, {
      waypoints: current.filter((_, i) => i !== index) as unknown as import("@/core/types").Json[],
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Rotas ({routes.length})</h3>
        {!creating && (
          <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Nova rota
          </Button>
        )}
      </div>

      {/* New route form */}
      {creating && (
        <form
          onSubmit={handleCreate}
          className="rounded-md border p-3 space-y-2 bg-muted/40"
        >
          <div className="space-y-1">
            <Label className="text-xs">Nome *</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              placeholder="Ex: Rota Norte"
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Consultor</Label>
            <Select
              value={form.consultant_id || "none"}
              onValueChange={(v) => setField("consultant_id", !v || v === "none" ? "" : v)}
            >
              <SelectTrigger className="h-8 text-sm">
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
          <div className="space-y-1">
            <Label className="text-xs">Data agendada</Label>
            <Input
              type="date"
              value={form.scheduled_date}
              onChange={(e) => setField("scheduled_date", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "A criar…" : "Criar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => { setCreating(false); setForm(EMPTY_FORM); }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {/* Route list */}
      {routes.length === 0 && !creating && (
        <p className="text-xs text-muted-foreground">
          Sem rotas. Crie uma para organizar as visitas.
        </p>
      )}

      <ul className="space-y-2">
        {routes.map((route) => {
          const waypoints = ((route.waypoints as unknown) as Waypoint[]) ?? [];
          const expanded = expandedRouteId === route.id;
          const consultant = consultants.find((c) => c.id === route.consultant_id);

          return (
            <li key={route.id} className="rounded-md border overflow-hidden">
              {/* Route header */}
              <div
                className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-accent"
                onClick={() =>
                  setExpandedRouteId(expanded ? null : route.id)
                }
              >
                {expanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{route.name}</p>
                  <div className="flex gap-1.5 flex-wrap mt-0.5">
                    {consultant && (
                      <span className="text-xs text-muted-foreground">
                        {consultant.nome}
                      </span>
                    )}
                    {route.scheduled_date && (
                      <Badge variant="outline" className="text-xs">
                        {route.scheduled_date}
                      </Badge>
                    )}
                    <Badge variant="secondary" className="text-xs">
                      {waypoints.length} pontos
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Eliminar rota "${route.name}"?`))
                      onDeleteRoute(route.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              {/* Waypoints section */}
              {expanded && (
                <div className="border-t bg-muted/30 px-3 py-2 space-y-2">
                  {waypoints.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Sem pontos de passagem.
                    </p>
                  ) : (
                    <ol className="space-y-1">
                      {waypoints.map((wp, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span className="text-muted-foreground shrink-0 w-4">
                            {idx + 1}.
                          </span>
                          <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" />
                          <span className="flex-1 truncate">
                            {wp.label || `${wp.lat.toFixed(4)}, ${wp.lng.toFixed(4)}`}
                          </span>
                          <button
                            className="text-destructive hover:opacity-70"
                            onClick={() => removeWaypoint(route, idx)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Add waypoint */}
                  <div className="flex gap-1.5 items-end">
                    <div className="space-y-0.5 flex-1">
                      <Label className="text-xs">Lat</Label>
                      <Input
                        className="h-7 text-xs"
                        placeholder="32.65"
                        value={newWaypoint.lat}
                        onChange={(e) =>
                          setNewWaypoint((w) => ({ ...w, lat: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-0.5 flex-1">
                      <Label className="text-xs">Lng</Label>
                      <Input
                        className="h-7 text-xs"
                        placeholder="-16.9"
                        value={newWaypoint.lng}
                        onChange={(e) =>
                          setNewWaypoint((w) => ({ ...w, lng: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-0.5 flex-1">
                      <Label className="text-xs">Label</Label>
                      <Input
                        className="h-7 text-xs"
                        placeholder="Opcional"
                        value={newWaypoint.label}
                        onChange={(e) =>
                          setNewWaypoint((w) => ({ ...w, label: e.target.value }))
                        }
                      />
                    </div>
                    <Button
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      onClick={() => addWaypoint(route)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
