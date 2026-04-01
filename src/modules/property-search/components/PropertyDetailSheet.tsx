import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  ENERGY_CLASSES,
  PIPELINE_STAGES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
} from "@/core/types";
import type { Property, Parish } from "@/core/types";
import type { SceCertificate } from "@/core/services";
import {
  formatPrice,
  formatArea,
  formatDate,
  formatBedrooms,
} from "@/core/utils/formatters";

interface PropertyDetailSheetProps {
  property: Property | null;
  certificate: SceCertificate | null;
  parishes: Parish[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function Field({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
}

function ColorBadge({
  label,
  color,
  variant = "border",
}: {
  label: string;
  color: string;
  variant?: "fill" | "border";
}) {
  if (variant === "fill") {
    return (
      <span
        className="text-xs font-bold px-2 py-0.5 rounded text-white"
        style={{ backgroundColor: color }}
      >
        {label}
      </span>
    );
  }
  return (
    <span
      className="text-xs px-2 py-0.5 rounded border"
      style={{ borderColor: color, color }}
    >
      {label}
    </span>
  );
}

export function PropertyDetailSheet({
  property,
  certificate,
  parishes,
  open,
  onOpenChange,
}: PropertyDetailSheetProps) {
  if (!property) return null;

  const parish = parishes.find((p) => p.id === property.parish_id);
  const pipeline = PIPELINE_STAGES.find((s) => s.value === property.pipeline);
  const status = PROPERTY_STATUSES.find((s) => s.value === property.status);
  const propType = PROPERTY_TYPES.find((t) => t.value === property.type);
  const energyClass = ENERGY_CLASSES.find(
    (c) => c.value === property.energy_class,
  );

  // Parse perito from notes (fallback if no linked certificate)
  let perito: string | null = certificate?.expert_number ?? null;
  if (!perito && property.notes) {
    const match = property.notes.match(/Perito:\s*([^|]+)/);
    if (match) perito = match[1].trim();
  }

  // Prefer certificate data for dates; fall back to notes parsing
  let issueDate = certificate?.issue_date ?? null;
  let expiryDate = certificate?.validity_date ?? null;
  if (!issueDate && property.notes) {
    const m = property.notes.match(/Emissão:\s*([^|]+)/);
    if (m) issueDate = m[1].trim();
  }
  if (!expiryDate && property.notes) {
    const m = property.notes.match(/Validade:\s*([^|]+)/);
    if (m) expiryDate = m[1].trim();
  }

  const certNumber =
    certificate?.certificate_number ??
    (() => {
      if (!property.notes) return null;
      const m = property.notes.match(/Certificado SCE:\s*([^|]+)/);
      return m ? m[1].trim() : null;
    })();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[420px] sm:max-w-[420px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{property.title}</SheetTitle>
          <SheetDescription>
            {property.ref ? `Ref: ${property.ref}` : "Detalhes do imóvel"}
          </SheetDescription>
        </SheetHeader>

        {/* Badges */}
        <div className="px-4 flex flex-wrap gap-1.5">
          {energyClass && (
            <ColorBadge
              label={energyClass.label}
              color={energyClass.color}
              variant="fill"
            />
          )}
          {pipeline && (
            <ColorBadge label={pipeline.label} color={pipeline.color} />
          )}
          {status && (
            <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
              {status.label}
            </span>
          )}
          {propType && (
            <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
              {propType.label}
            </span>
          )}
        </div>

        <Separator className="mx-4" />

        {/* Main fields */}
        <dl className="px-4 grid grid-cols-2 gap-x-4 gap-y-3">
          <Field label="Preço" value={formatPrice(property.price)} />
          <Field label="Área" value={formatArea(property.area)} />
          <Field label="Quartos" value={formatBedrooms(property.bedrooms)} />
          <Field
            label="Casas de banho"
            value={property.bathrooms != null ? String(property.bathrooms) : null}
          />
        </dl>

        <Separator className="mx-4" />

        {/* Location */}
        <dl className="px-4 grid grid-cols-1 gap-y-3">
          <Field
            label="Morada"
            value={[property.address, property.locality]
              .filter(Boolean)
              .join(", ")}
          />
          <Field
            label="Freguesia"
            value={
              parish
                ? `${parish.name}, ${parish.municipality}`
                : null
            }
          />
          {property.lat != null && property.lng != null && (
            <Field
              label="Coordenadas"
              value={`${property.lat.toFixed(5)}, ${property.lng.toFixed(5)}`}
            />
          )}
        </dl>

        <Separator className="mx-4" />

        {/* Certificate / SCE data */}
        <div className="px-4">
          <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
            Certificado SCE
          </h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="N.º Certificado" value={certNumber} />
            <Field label="Classe energética" value={energyClass?.label} />
            <Field label="Perito" value={perito} />
            <Field
              label="Tipo documento"
              value={certificate?.document_type}
            />
            <Field label="Data emissão" value={issueDate ? formatDate(issueDate) : null} />
            <Field label="Data validade" value={expiryDate ? formatDate(expiryDate) : null} />
            <Field label="Art. matricial" value={certificate?.matricial_article} />
            <Field label="Fração" value={certificate?.fraction} />
          </dl>
          {!certNumber && !perito && (
            <p className="text-xs text-muted-foreground italic">
              Sem certificado SCE associado
            </p>
          )}
        </div>

        <Separator className="mx-4" />

        {/* Owner */}
        {(property.owner_name || property.owner_contact) && (
          <>
            <div className="px-4">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
                Proprietário
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Field label="Nome" value={property.owner_name} />
                <Field label="Contacto" value={property.owner_contact} />
              </dl>
            </div>
            <Separator className="mx-4" />
          </>
        )}

        {/* Description */}
        {property.description && (
          <div className="px-4">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
              Descrição
            </h3>
            <p className="text-sm whitespace-pre-wrap">{property.description}</p>
          </div>
        )}

        {/* Notes (excluding parsed fields) */}
        {property.notes && (
          <div className="px-4 pb-4">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
              Notas
            </h3>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">
              {property.notes}
            </p>
          </div>
        )}

        {/* Timestamps */}
        <div className="px-4 pb-6 text-xs text-muted-foreground">
          Criado: {formatDate(property.created_at)} &middot; Atualizado:{" "}
          {formatDate(property.updated_at)}
        </div>
      </SheetContent>
    </Sheet>
  );
}
