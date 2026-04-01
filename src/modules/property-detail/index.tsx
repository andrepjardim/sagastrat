import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getPropertyById } from "@/core/services";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice, formatArea, formatBedrooms, formatDate } from "@/core/utils/formatters";
import { PIPELINE_STAGES, ENERGY_CLASSES, PROPERTY_TYPES, PROPERTY_STATUSES } from "@/core/types";
import type { Property } from "@/core/types";
import { ArrowLeft, Pencil } from "lucide-react";

export default function PropertyDetailModule() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getPropertyById(id)
      .then(setProperty)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 space-y-4 max-w-2xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="p-6 text-destructive">
        <p>{error ?? "Imóvel não encontrado"}</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => navigate(-1)}>
          Voltar
        </Button>
      </div>
    );
  }

  const pipeline = PIPELINE_STAGES.find((s) => s.value === property.pipeline);
  const energyClass = ENERGY_CLASSES.find((c) => c.value === property.energy_class);
  const typeLabel = PROPERTY_TYPES.find((t) => t.value === property.type)?.label;
  const statusLabel = PROPERTY_STATUSES.find((s) => s.value === property.status)?.label;

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-bold flex-1 truncate">{property.title}</h1>
        <Button size="sm" onClick={() => navigate(`/properties/${property.id}/edit`)}>
          <Pencil className="h-4 w-4 mr-1" />
          Editar
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {typeLabel && <Badge variant="secondary">{typeLabel}</Badge>}
        {statusLabel && <Badge variant="outline">{statusLabel}</Badge>}
        {pipeline && (
          <Badge variant="outline" style={{ borderColor: pipeline.color, color: pipeline.color }}>
            {pipeline.label}
          </Badge>
        )}
        {energyClass && (
          <span
            className="text-xs font-bold px-2 py-0.5 rounded text-white"
            style={{ backgroundColor: energyClass.color }}
          >
            {energyClass.value}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        {property.price != null && (
          <div>
            <p className="text-xs text-muted-foreground">Preço</p>
            <p className="font-semibold">{formatPrice(property.price)}</p>
          </div>
        )}
        {property.area != null && (
          <div>
            <p className="text-xs text-muted-foreground">Área</p>
            <p className="font-semibold">{formatArea(property.area)}</p>
          </div>
        )}
        {property.bedrooms != null && (
          <div>
            <p className="text-xs text-muted-foreground">Tipologia</p>
            <p className="font-semibold">{formatBedrooms(property.bedrooms)}</p>
          </div>
        )}
        {property.bathrooms != null && (
          <div>
            <p className="text-xs text-muted-foreground">WC</p>
            <p className="font-semibold">{property.bathrooms}</p>
          </div>
        )}
        {property.address && (
          <div className="col-span-2">
            <p className="text-xs text-muted-foreground">Morada</p>
            <p>{property.address}{property.locality ? `, ${property.locality}` : ""}</p>
          </div>
        )}
        {property.ref && (
          <div>
            <p className="text-xs text-muted-foreground">Referência</p>
            <p>{property.ref}</p>
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground">Criado em</p>
          <p>{formatDate(property.created_at)}</p>
        </div>
      </div>

      {property.description && (
        <div>
          <p className="text-xs text-muted-foreground mb-1">Descrição</p>
          <p className="text-sm whitespace-pre-wrap">{property.description}</p>
        </div>
      )}

      {property.notes && (
        <div>
          <p className="text-xs text-muted-foreground mb-1">Notas</p>
          <p className="text-sm whitespace-pre-wrap">{property.notes}</p>
        </div>
      )}

      {property.owner_name && (
        <div className="grid grid-cols-2 gap-4 text-sm border-t pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Proprietário</p>
            <p>{property.owner_name}</p>
          </div>
          {property.owner_contact && (
            <div>
              <p className="text-xs text-muted-foreground">Contacto</p>
              <p>{property.owner_contact}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
