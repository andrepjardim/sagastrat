import { useState, useEffect, useCallback } from "react";
import {
  getZones,
  createZone,
  updateZone,
  deleteZone,
  getRoutes,
  createRoute,
  updateRoute,
  deleteRoute,
  getConsultants,
} from "@/core/services";
import type {
  Zone,
  ZoneInsert,
  ZoneUpdate,
  Route,
  RouteInsert,
  RouteUpdate,
  Consultant,
} from "@/core/types";

export function useZones() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Draw mode: when true, the map shows the leaflet-draw toolbar
  const [drawMode, setDrawMode] = useState(false);
  // Polygon drawn but not yet saved — waiting for the form to be filled
  const [pendingGeojson, setPendingGeojson] = useState<object | null>(null);

  useEffect(() => {
    Promise.all([getZones(), getConsultants()])
      .then(([z, c]) => {
        setZones(z);
        setConsultants(c);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Load routes when a zone is selected
  useEffect(() => {
    if (!selectedZoneId) {
      setRoutes([]);
      return;
    }
    getRoutes(selectedZoneId)
      .then(setRoutes)
      .catch((e) => setError(e.message));
  }, [selectedZoneId]);

  const handleCreateZone = useCallback(async (data: ZoneInsert) => {
    const created = await createZone(data);
    setZones((z) => [created, ...z]);
    setSelectedZoneId(created.id);
    setPendingGeojson(null);
    setDrawMode(false);
  }, []);

  const handleUpdateZone = useCallback(async (id: string, data: ZoneUpdate) => {
    const updated = await updateZone(id, data);
    setZones((z) => z.map((zone) => (zone.id === id ? updated : zone)));
  }, []);

  const handleDeleteZone = useCallback(async (id: string) => {
    await deleteZone(id);
    setZones((z) => z.filter((zone) => zone.id !== id));
    if (selectedZoneId === id) setSelectedZoneId(null);
  }, [selectedZoneId]);

  const handleCreateRoute = useCallback(async (data: RouteInsert) => {
    const created = await createRoute(data);
    setRoutes((r) => [...r, created]);
  }, []);

  const handleUpdateRoute = useCallback(async (id: string, data: RouteUpdate) => {
    const updated = await updateRoute(id, data);
    setRoutes((r) => r.map((route) => (route.id === id ? updated : route)));
  }, []);

  const handleDeleteRoute = useCallback(async (id: string) => {
    await deleteRoute(id);
    setRoutes((r) => r.filter((route) => route.id !== id));
  }, []);

  const onPolygonDrawn = useCallback((geojson: object) => {
    setPendingGeojson(geojson);
    setDrawMode(false);
  }, []);

  const cancelDraw = useCallback(() => {
    setDrawMode(false);
    setPendingGeojson(null);
  }, []);

  const selectedZone = zones.find((z) => z.id === selectedZoneId) ?? null;

  return {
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
    setPendingGeojson,
    cancelDraw,
    onPolygonDrawn,
    createZone: handleCreateZone,
    updateZone: handleUpdateZone,
    deleteZone: handleDeleteZone,
    createRoute: handleCreateRoute,
    updateRoute: handleUpdateRoute,
    deleteRoute: handleDeleteRoute,
  };
}
