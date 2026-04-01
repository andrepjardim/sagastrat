import { useState } from "react";
import { MapPin, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ZONE_STATUSES, ZONE_COLORS } from "@/core/types";
import type { ZoneInsert, ZoneUpdate } from "@/core/types";
import { useZones } from "./hooks/useZones";
import { ZoneMap } from "./components/ZoneMap";
import { ZoneList } from "./components/ZoneList";
import { ZoneFormSheet } from "./components/ZoneFormSheet";
import { RouteEditor } from "./components/RouteEditor";
import type { Zone } from "@/core/types";

export default function ZonesModule() {
  const {
    zones,
    consultants,
    selectedZone,
    selectedZoneId,
    setSelectedZoneId,
    routes,
    loading,
    error,
    drawMode,
    setDrawMode,
    pendingGeojson,
    cancelDraw,
    onPolygonDrawn,
    createZone,
    updateZone,
    deleteZone,
    createRoute,
    updateRoute,
    deleteRoute,
  } = useZones();

  // Sheet state: "create" (after drawing), "edit" (editing existing), null
  const [sheetMode, setSheetMode] = useState<"create" | "edit" | null>(null);
  const [editingZone, setEditingZone] = useState<Zone | null>(null);

  // Color picked for next zone (shown while in draw mode)
  const [nextColor, setNextColor] = useState(ZONE_COLORS[0]);

  function handleNewZone() {
    setDrawMode(true);
    setSelectedZoneId(null);
  }

  function handlePolygonDrawn(geojson: object) {
    onPolygonDrawn(geojson);
    setSheetMode("create");
  }

  function handleEdit(zone: Zone) {
    setEditingZone(zone);
    setSheetMode("edit");
  }

  async function handleSave(data: ZoneInsert | ZoneUpdate) {
    if (sheetMode === "create") {
      await createZone({ ...(data as ZoneInsert), geojson: pendingGeojson as import("@/core/types").Json });
    } else if (sheetMode === "edit" && editingZone) {
      await updateZone(editingZone.id, data as ZoneUpdate);
    }
    setSheetMode(null);
    setEditingZone(null);
  }

  function handleSheetCancel() {
    if (sheetMode === "create") cancelDraw();
    setSheetMode(null);
    setEditingZone(null);
  }

  const statusInfo = selectedZone
    ? ZONE_STATUSES.find((s) => s.value === selectedZone.status)
    : null;

  return (
    <div className="flex h-full">
      {/* Left sidebar */}
      <div className="w-64 shrink-0 border-r flex flex-col">
        <div className="px-3 py-3 border-b flex items-center justify-between">
          <h1 className="text-sm font-semibold">Zonas</h1>
          <Button
            size="sm"
            onClick={handleNewZone}
            disabled={drawMode}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Nova Zona
          </Button>
        </div>

        {error && (
          <p className="px-3 py-2 text-xs text-destructive">{error}</p>
        )}

        {loading ? (
          <div className="p-3 space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          <ZoneList
            zones={zones}
            loading={false}
            selectedZoneId={selectedZoneId}
            onSelect={(id) =>
              setSelectedZoneId(selectedZoneId === id ? null : id)
            }
            onEdit={handleEdit}
            onDelete={deleteZone}
          />
        )}
      </div>

      {/* Main content: map + optional detail panel */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Draw mode banner */}
        {drawMode && (
          <div className="flex items-center gap-3 px-4 py-2 bg-primary text-primary-foreground text-sm">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="flex-1">
              Desenhe o polígono da zona no mapa usando as ferramentas de desenho.
            </span>
            {/* Color picker for the new zone */}
            <div className="flex gap-1.5">
              {ZONE_COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  className={`h-5 w-5 rounded-full border-2 ${
                    nextColor === c ? "border-white" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => setNextColor(c)}
                />
              ))}
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={cancelDraw}
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Cancelar
            </Button>
          </div>
        )}

        <div className="flex flex-1 min-h-0">
          {/* Map */}
          <div className="flex-1 relative">
            <ZoneMap
              zones={zones}
              selectedZoneId={selectedZoneId}
              onZoneClick={(id) =>
                setSelectedZoneId(selectedZoneId === id ? null : id)
              }
              drawMode={drawMode}
              drawColor={nextColor}
              onPolygonDrawn={handlePolygonDrawn}
            />
          </div>

          {/* Zone detail panel (when zone selected) */}
          {selectedZone && !drawMode && (
            <div className="w-72 shrink-0 border-l flex flex-col overflow-y-auto">
              <div className="px-4 py-3 border-b flex items-start gap-2">
                <span
                  className="mt-1 h-4 w-4 rounded-full shrink-0 border"
                  style={{ backgroundColor: selectedZone.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {selectedZone.name}
                  </p>
                  {statusInfo && (
                    <Badge
                      variant="outline"
                      className="text-xs mt-0.5"
                      style={{
                        borderColor: statusInfo.color,
                        color: statusInfo.color,
                      }}
                    >
                      {statusInfo.label}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleEdit(selectedZone)}
                  >
                    Editar
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => setSelectedZoneId(null)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="px-4 py-3 flex-1">
                <RouteEditor
                  zoneId={selectedZone.id}
                  routes={routes}
                  consultants={consultants}
                  onCreateRoute={createRoute}
                  onUpdateRoute={updateRoute}
                  onDeleteRoute={deleteRoute}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Zone form sheet */}
      <ZoneFormSheet
        open={sheetMode !== null}
        onOpenChange={(v) => { if (!v) handleSheetCancel(); }}
        zone={sheetMode === "edit" ? editingZone : null}
        pendingGeojson={sheetMode === "create" ? pendingGeojson : null}
        consultants={consultants}
        onSave={handleSave}
        onCancel={handleSheetCancel}
      />
    </div>
  );
}
