import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Pencil, Trash2 } from "lucide-react";
import { ZONE_STATUSES } from "@/core/types";
import type { Zone } from "@/core/types";

interface ZoneListProps {
  zones: Zone[];
  loading: boolean;
  selectedZoneId: string | null;
  onSelect: (id: string) => void;
  onEdit: (zone: Zone) => void;
  onDelete: (id: string) => void;
}

export function ZoneList({
  zones,
  loading,
  selectedZoneId,
  onSelect,
  onEdit,
  onDelete,
}: ZoneListProps) {
  if (loading) {
    return (
      <div className="space-y-2 p-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (zones.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm gap-2 p-6">
        <MapPin className="h-8 w-8 opacity-40" />
        <p>Sem zonas criadas.</p>
        <p className="text-xs">Use "Nova Zona" para desenhar no mapa.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y overflow-y-auto flex-1">
      {zones.map((zone) => {
        const statusInfo = ZONE_STATUSES.find((s) => s.value === zone.status);
        const isSelected = selectedZoneId === zone.id;

        return (
          <li
            key={zone.id}
            className={`flex items-start gap-2 px-3 py-2.5 cursor-pointer hover:bg-accent transition-colors ${
              isSelected ? "bg-accent" : ""
            }`}
            onClick={() => onSelect(zone.id)}
          >
            {/* Color swatch */}
            <span
              className="mt-0.5 h-4 w-4 shrink-0 rounded-full border"
              style={{ backgroundColor: zone.color }}
            />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{zone.name}</p>
              {statusInfo && (
                <Badge
                  variant="outline"
                  className="text-xs mt-0.5"
                  style={{ borderColor: statusInfo.color, color: statusInfo.color }}
                >
                  {statusInfo.label}
                </Badge>
              )}
            </div>

            <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onEdit(zone)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => {
                  if (confirm(`Eliminar zona "${zone.name}"?`)) onDelete(zone.id);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
