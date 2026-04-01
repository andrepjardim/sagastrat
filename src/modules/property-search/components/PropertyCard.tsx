import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatPrice, formatArea, formatBedrooms } from "@/core/utils/formatters";
import { PIPELINE_STAGES, ENERGY_CLASSES } from "@/core/types";
import type { Property } from "@/core/types";

interface PropertyCardProps {
  property: Property;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export function PropertyCard({ property, isSelected, onSelect }: PropertyCardProps) {
  const pipeline = PIPELINE_STAGES.find((s) => s.value === property.pipeline);
  const energyClass = ENERGY_CLASSES.find((c) => c.value === property.energy_class);

  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "ring-2 ring-primary" : ""
      }`}
      onClick={() => onSelect(property.id)}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{property.title}</p>
            {property.address && (
              <p className="text-xs text-muted-foreground truncate">
                {property.address}
                {property.locality ? `, ${property.locality}` : ""}
              </p>
            )}
          </div>
          {energyClass && (
            <span
              className="shrink-0 text-xs font-bold px-1.5 py-0.5 rounded text-white"
              style={{ backgroundColor: energyClass.color }}
            >
              {energyClass.value}
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2 flex-wrap">
          {property.price != null && (
            <span className="text-sm font-semibold">
              {formatPrice(property.price)}
            </span>
          )}
          {property.area != null && (
            <span className="text-xs text-muted-foreground">
              {formatArea(property.area)}
            </span>
          )}
          {property.bedrooms != null && (
            <span className="text-xs text-muted-foreground">
              {formatBedrooms(property.bedrooms)}
            </span>
          )}
        </div>

        {pipeline && (
          <div className="mt-2">
            <Badge
              variant="outline"
              className="text-xs"
              style={{ borderColor: pipeline.color, color: pipeline.color }}
            >
              {pipeline.label}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
