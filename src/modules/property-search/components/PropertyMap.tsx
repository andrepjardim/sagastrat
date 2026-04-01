import { useEffect, useCallback, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ENERGY_CLASSES,
  PIPELINE_STAGES,
  PROPERTY_STATUSES,
} from "@/core/types";
import type { Property, Parish } from "@/core/types";
import { useAppStore } from "@/core/store";
import { getLayer } from "../mapLayers";

// Fix default Leaflet icon path issue with bundlers
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const MADEIRA_CENTER: [number, number] = [32.7607, -16.9595];
const MADEIRA_ZOOM = 10;

function makeIcon(energyClass: string | null, selected: boolean): L.DivIcon {
  const found = ENERGY_CLASSES.find((c) => c.value === energyClass);
  const color = found?.color ?? "#888";
  const label = energyClass ?? "?";

  if (!selected) {
    return L.divIcon({
      className: "",
      html: `
        <svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 0C6.268 0 0 6.268 0 14c0 9.333 14 22 14 22S28 23.333 28 14C28 6.268 21.732 0 14 0z"
            fill="${color}" stroke="white" stroke-width="1.5"/>
          <text x="14" y="17" text-anchor="middle" dominant-baseline="middle"
            font-family="sans-serif" font-size="9" font-weight="bold" fill="white">
            ${label}
          </text>
        </svg>
      `,
      iconSize: [28, 36],
      iconAnchor: [14, 36],
      popupAnchor: [0, -36],
    });
  }

  // Selected: larger icon with white ring
  return L.divIcon({
    className: "",
    html: `
      <svg width="38" height="48" viewBox="0 0 38 48" xmlns="http://www.w3.org/2000/svg">
        <path d="M19 2C10.268 2 4 8.268 4 16c0 9.333 15 28 15 28S34 25.333 34 16C34 8.268 27.732 2 19 2z"
          fill="white" stroke="${color}" stroke-width="3"/>
        <path d="M19 4C11.268 4 6 9.768 6 16.5c0 8.333 13 24.5 13 24.5S32 24.833 32 16.5C32 9.768 26.732 4 19 4z"
          fill="${color}"/>
        <text x="19" y="19" text-anchor="middle" dominant-baseline="middle"
          font-family="sans-serif" font-size="12" font-weight="bold" fill="white">
          ${label}
        </text>
      </svg>
    `,
    iconSize: [38, 48],
    iconAnchor: [19, 48],
    popupAnchor: [0, -48],
  });
}

// ── Individual marker with ref-based popup control ───────────────────────────

interface PropertyMarkerProps {
  property: Property;
  isSelected: boolean;
  parishes: Parish[];
  onMarkerClick: (id: string) => void;
  onOpenDetail: (property: Property) => void;
}

function PropertyMarker({
  property,
  isSelected,
  parishes,
  onMarkerClick,
  onOpenDetail,
}: PropertyMarkerProps) {
  const markerRef = useRef<L.Marker>(null);

  // Open popup programmatically when selected (from list click)
  useEffect(() => {
    if (isSelected && markerRef.current) {
      markerRef.current.openPopup();
    }
  }, [isSelected]);

  const parish = parishes.find((p) => p.id === property.parish_id);
  const pipeline = PIPELINE_STAGES.find((s) => s.value === property.pipeline);
  const status = PROPERTY_STATUSES.find((s) => s.value === property.status);
  const energyClass = ENERGY_CLASSES.find(
    (c) => c.value === property.energy_class,
  );

  // Parse perito from notes if present
  let perito: string | null = null;
  if (property.notes) {
    const match = property.notes.match(/Perito:\s*([^|]+)/);
    if (match) perito = match[1].trim();
  }

  // Parse dates from notes
  let issueDate: string | null = null;
  let expiryDate: string | null = null;
  if (property.notes) {
    const issueMatch = property.notes.match(/Emissão:\s*([^|]+)/);
    if (issueMatch) issueDate = issueMatch[1].trim();
    const validityMatch = property.notes.match(/Validade:\s*([^|]+)/);
    if (validityMatch) expiryDate = validityMatch[1].trim();
  }

  return (
    <Marker
      ref={markerRef}
      position={[property.lat!, property.lng!]}
      icon={makeIcon(property.energy_class, isSelected)}
      zIndexOffset={isSelected ? 1000 : 0}
      eventHandlers={{
        click: () => onMarkerClick(property.id),
      }}
    >
      <Popup maxWidth={280} minWidth={220} className="property-popup">
        <div className="text-sm">
          {/* Title + Ref */}
          <p className="font-semibold leading-tight">{property.title}</p>
          {property.ref && (
            <p className="text-[11px] text-gray-400 mt-0.5">
              Ref: {property.ref}
            </p>
          )}

          {/* Address + Parish */}
          {(property.address || property.locality) && (
            <p className="text-xs text-gray-500 mt-1.5">
              {[property.address, property.locality]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          {parish && (
            <p className="text-xs text-gray-500">
              {parish.name}, {parish.municipality}
            </p>
          )}

          {/* Badges: energy class + pipeline + status */}
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            {energyClass && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
                style={{ backgroundColor: energyClass.color }}
              >
                {energyClass.value}
              </span>
            )}
            {pipeline && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded border"
                style={{ borderColor: pipeline.color, color: pipeline.color }}
              >
                {pipeline.label}
              </span>
            )}
            {status && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                {status.label}
              </span>
            )}
          </div>

          {/* Perito */}
          {perito && (
            <p className="mt-1.5 text-xs">
              <span className="text-gray-500">Perito:</span> {perito}
            </p>
          )}

          {/* Dates */}
          {(issueDate || expiryDate) && (
            <div className="mt-1 text-[11px] flex gap-3 text-gray-500">
              {issueDate && <span>Emissão: {issueDate}</span>}
              {expiryDate && <span>Validade: {expiryDate}</span>}
            </div>
          )}

          {/* "Ver mais info" button */}
          <button
            className="mt-2.5 w-full text-center text-xs font-medium text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-1.5 hover:bg-blue-50 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(property);
            }}
          >
            Ver mais info
          </button>
        </div>
      </Popup>
    </Marker>
  );
}

// ── Map helper components ────────────────────────────────────────────────────

function FlyToSelected({
  selectedId,
  properties,
}: {
  selectedId: string | null;
  properties: Property[];
}) {
  const map = useMap();
  const prevIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedId || selectedId === prevIdRef.current) return;
    prevIdRef.current = selectedId;
    const prop = properties.find((p) => p.id === selectedId);
    if (prop?.lat != null && prop?.lng != null) {
      map.flyTo([prop.lat, prop.lng], Math.max(map.getZoom(), 15), {
        duration: 0.8,
      });
    }
  }, [selectedId, properties, map]);

  return null;
}

function MapCenterTracker({
  onCenterChange,
}: {
  onCenterChange: (center: [number, number], zoom: number) => void;
}) {
  const stableOnChange = useCallback(onCenterChange, []); // eslint-disable-line react-hooks/exhaustive-deps
  useMapEvents({
    moveend: (e) => {
      const c = e.target.getCenter();
      stableOnChange([c.lat, c.lng], e.target.getZoom());
    },
    zoomend: (e) => {
      const c = e.target.getCenter();
      stableOnChange([c.lat, c.lng], e.target.getZoom());
    },
  });
  return null;
}

function ActiveTileLayer() {
  const mapLayer = useAppStore((s) => s.mapLayer);
  const layer = getLayer(mapLayer);

  return (
    <>
      <TileLayer
        key={layer.id}
        attribution={layer.attribution}
        url={layer.url}
        maxZoom={layer.maxZoom}
      />
      {layer.overlayUrl && (
        <TileLayer
          key={`${layer.id}-overlay`}
          url={layer.overlayUrl}
          attribution=""
          maxZoom={layer.maxZoom}
          opacity={0.8}
        />
      )}
    </>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface PropertyMapProps {
  properties: Property[];
  parishes: Parish[];
  selectedId: string | null;
  onMarkerClick: (id: string) => void;
  onOpenDetail: (property: Property) => void;
  initialCenter?: [number, number];
  initialZoom?: number;
  onCenterChange?: (center: [number, number], zoom: number) => void;
}

export function PropertyMap({
  properties,
  parishes,
  selectedId,
  onMarkerClick,
  onOpenDetail,
  initialCenter,
  initialZoom,
  onCenterChange,
}: PropertyMapProps) {
  const mapped = properties.filter((p) => p.lat != null && p.lng != null);

  return (
    <MapContainer
      center={initialCenter ?? MADEIRA_CENTER}
      zoom={initialZoom ?? MADEIRA_ZOOM}
      className="w-full h-full z-0"
    >
      <ActiveTileLayer />
      <FlyToSelected selectedId={selectedId} properties={properties} />
      {onCenterChange && (
        <MapCenterTracker onCenterChange={onCenterChange} />
      )}
      {mapped.map((p) => (
        <PropertyMarker
          key={p.id}
          property={p}
          isSelected={selectedId === p.id}
          parishes={parishes}
          onMarkerClick={onMarkerClick}
          onOpenDetail={onOpenDetail}
        />
      ))}
    </MapContainer>
  );
}
