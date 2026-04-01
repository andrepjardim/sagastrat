import { useState } from "react";
import { MapContainer, TileLayer, CircleMarker, useMapEvents } from "react-leaflet";
import { MapPin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { updateGeocode, type SceCertificate } from "@/core/services/sceService";

const MADEIRA_CENTER: [number, number] = [32.65, -16.9];

function ClickHandler({ onPlace }: { onPlace: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPlace(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface ManualPlacerProps {
  cert: SceCertificate;
  onSaved: (id: string, lat: number, lng: number) => void;
  onClose: () => void;
}

export function ManualPlacer({ cert, onSaved, onClose }: ManualPlacerProps) {
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label =
    [cert.address, cert.locality, cert.parish_name, cert.municipality]
      .filter(Boolean)
      .join(", ") || cert.certificate_number;

  async function handleSave() {
    if (!coords) return;
    setSaving(true);
    setError(null);
    try {
      await updateGeocode(cert.id, coords[0], coords[1]);
      onSaved(cert.id, coords[0], coords[1]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex flex-col w-full sm:max-w-lg p-0">
        <SheetHeader className="px-4 pt-4 pb-2">
          <SheetTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            Localizar manualmente
          </SheetTitle>
          <SheetDescription className="text-xs">{label}</SheetDescription>
        </SheetHeader>

        <p className="px-4 text-xs text-muted-foreground">
          Clica no mapa para colocar o pin na localização correcta.
          {coords && (
            <span className="ml-2 font-mono text-foreground">
              {coords[0].toFixed(5)}, {coords[1].toFixed(5)}
            </span>
          )}
        </p>

        <div
          className="flex-1 mx-4 my-2 rounded-md overflow-hidden border"
          style={{ minHeight: 380 }}
        >
          <MapContainer
            center={MADEIRA_CENTER}
            zoom={11}
            style={{ height: "100%", width: "100%", minHeight: 380 }}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            />
            <ClickHandler onPlace={(lat, lng) => setCoords([lat, lng])} />
            {coords && (
              <CircleMarker
                center={coords}
                radius={8}
                pathOptions={{
                  color: "#2563eb",
                  fillColor: "#3b82f6",
                  fillOpacity: 0.9,
                }}
              />
            )}
          </MapContainer>
        </div>

        {error && <p className="px-4 text-xs text-destructive">{error}</p>}

        <SheetFooter className="px-4 pb-4 flex-row gap-2">
          <Button onClick={handleSave} disabled={!coords || saving} className="gap-2">
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Guardar localização
          </Button>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
