import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import { GeoJSON } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import type { Zone } from "@/core/types";
import type { GeoJsonObject } from "geojson";

// Madeira center
const MADEIRA_CENTER: [number, number] = [32.65, -16.9];
const MADEIRA_ZOOM = 10;

interface DrawControlProps {
  color: string;
  onCreated: (geojson: object) => void;
}

function DrawControl({ color, onCreated }: DrawControlProps) {
  const map = useMap();
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const DrawClass = (L.Control as any).Draw;
    const drawControl = new DrawClass({
      edit: { featureGroup: drawnItems },
      draw: {
        polygon: {
          shapeOptions: { color, fillColor: color, fillOpacity: 0.3, weight: 2 },
          showArea: true,
        },
        polyline: false,
        rectangle: false,
        circle: false,
        marker: false,
        circlemarker: false,
      },
    });
    map.addControl(drawControl);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleCreated = (e: any) => {
      const layer = e.layer as L.Polygon;
      drawnItems.addLayer(layer);
      onCreatedRef.current(layer.toGeoJSON().geometry);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    map.on((L.Draw as any).Event.CREATED, handleCreated);

    return () => {
      map.removeControl(drawControl);
      map.removeLayer(drawnItems);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.off((L.Draw as any).Event.CREATED, handleCreated);
    };
  }, [map, color]);

  return null;
}

interface ZoneMapProps {
  zones: Zone[];
  selectedZoneId: string | null;
  onZoneClick: (id: string) => void;
  drawMode: boolean;
  drawColor: string;
  onPolygonDrawn: (geojson: object) => void;
}

export function ZoneMap({
  zones,
  selectedZoneId,
  onZoneClick,
  drawMode,
  drawColor,
  onPolygonDrawn,
}: ZoneMapProps) {
  return (
    <MapContainer
      center={MADEIRA_CENTER}
      zoom={MADEIRA_ZOOM}
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />

      {zones.map((zone) => (
        <GeoJSON
          key={`${zone.id}-${zone.color}-${selectedZoneId === zone.id}`}
          data={(zone.geojson as unknown) as GeoJsonObject}
          style={{
            color: zone.color,
            fillColor: zone.color,
            fillOpacity: selectedZoneId === zone.id ? 0.45 : 0.2,
            weight: selectedZoneId === zone.id ? 3 : 1.5,
          }}
          eventHandlers={{
            click: () => onZoneClick(zone.id),
          }}
        />
      ))}

      {drawMode && (
        <DrawControl color={drawColor} onCreated={onPolygonDrawn} />
      )}
    </MapContainer>
  );
}
