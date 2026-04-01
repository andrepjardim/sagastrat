import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} from "@/core/services";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  PROPERTY_TYPES,
  PROPERTY_STATUSES,
  PIPELINE_STAGES,
  ENERGY_CLASSES,
} from "@/core/types";
import type { PropertyInsert } from "@/core/types";
import { ArrowLeft, Trash2 } from "lucide-react";

type FormData = Omit<PropertyInsert, "id" | "created_at" | "updated_at">;

const EMPTY_FORM: FormData = {
  title: "",
  type: "apartamento",
  status: "disponivel",
  pipeline: "prospecto",
  ref: null,
  description: null,
  energy_class: null,
  price: null,
  area: null,
  bedrooms: null,
  bathrooms: null,
  address: null,
  locality: null,
  parish_id: null,
  lat: null,
  lng: null,
  photos: null,
  agent_id: null,
  owner_name: null,
  owner_contact: null,
  notes: null,
};

export default function PropertyCrudModule() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getPropertyById(id)
      .then((p) => {
        setForm({
          title: p.title,
          type: p.type as FormData["type"],
          status: p.status as FormData["status"],
          pipeline: p.pipeline as FormData["pipeline"],
          ref: p.ref,
          description: p.description,
          energy_class: p.energy_class as FormData["energy_class"],
          price: p.price,
          area: p.area,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          address: p.address,
          locality: p.locality,
          parish_id: p.parish_id,
          lat: p.lat,
          lng: p.lng,
          photos: p.photos,
          agent_id: p.agent_id,
          owner_name: p.owner_name,
          owner_contact: p.owner_contact,
          notes: p.notes,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  function set(key: keyof FormData, value: FormData[keyof FormData]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (isEdit && id) {
        await updateProperty(id, form);
        navigate(`/properties/${id}`);
      } else {
        const created = await createProperty(form as PropertyInsert);
        navigate(`/properties/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!id || !confirm("Eliminar este imóvel?")) return;
    await deleteProperty(id);
    navigate("/properties");
  }

  if (loading) {
    return (
      <div className="p-6 space-y-4 max-w-2xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-bold flex-1">
          {isEdit ? "Editar Imóvel" : "Novo Imóvel"}
        </h1>
        {isEdit && (
          <Button variant="destructive" size="sm" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-1" />
            Eliminar
          </Button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1">
            <Label htmlFor="title">Título *</Label>
            <Input
              id="title"
              required
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label>Tipo *</Label>
            <Select
              value={form.type}
              onValueChange={(v) => { if (v) set("type", v as FormData["type"]); }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROPERTY_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Estado *</Label>
            <Select
              value={form.status}
              onValueChange={(v) => { if (v) set("status", v as FormData["status"]); }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROPERTY_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Pipeline</Label>
            <Select
              value={form.pipeline ?? "prospecto"}
              onValueChange={(v) => { if (v) set("pipeline", v as FormData["pipeline"]); }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PIPELINE_STAGES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Classe Energética</Label>
            <Select
              value={form.energy_class ?? "none"}
              onValueChange={(v) =>
                set("energy_class", !v || v === "none" ? null : (v as FormData["energy_class"]))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Nenhuma" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                {ENERGY_CLASSES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="price">Preço (€)</Label>
            <Input
              id="price"
              type="number"
              min={0}
              value={form.price ?? ""}
              onChange={(e) =>
                set("price", e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="area">Área (m²)</Label>
            <Input
              id="area"
              type="number"
              min={0}
              value={form.area ?? ""}
              onChange={(e) =>
                set("area", e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="bedrooms">Quartos</Label>
            <Input
              id="bedrooms"
              type="number"
              min={0}
              max={20}
              value={form.bedrooms ?? ""}
              onChange={(e) =>
                set("bedrooms", e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="bathrooms">WC</Label>
            <Input
              id="bathrooms"
              type="number"
              min={0}
              max={20}
              value={form.bathrooms ?? ""}
              onChange={(e) =>
                set("bathrooms", e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>

          <div className="col-span-2 space-y-1">
            <Label htmlFor="address">Morada</Label>
            <Input
              id="address"
              value={form.address ?? ""}
              onChange={(e) => set("address", e.target.value || null)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="locality">Localidade</Label>
            <Input
              id="locality"
              value={form.locality ?? ""}
              onChange={(e) => set("locality", e.target.value || null)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="ref">Referência</Label>
            <Input
              id="ref"
              value={form.ref ?? ""}
              onChange={(e) => set("ref", e.target.value || null)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="owner_name">Proprietário</Label>
            <Input
              id="owner_name"
              value={form.owner_name ?? ""}
              onChange={(e) => set("owner_name", e.target.value || null)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="owner_contact">Contacto Proprietário</Label>
            <Input
              id="owner_contact"
              value={form.owner_contact ?? ""}
              onChange={(e) => set("owner_contact", e.target.value || null)}
            />
          </div>

          <div className="col-span-2 space-y-1">
            <Label htmlFor="notes">Notas</Label>
            <textarea
              id="notes"
              rows={3}
              className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value || null)}
            />
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? "A guardar…" : isEdit ? "Guardar alterações" : "Criar imóvel"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(-1)}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
