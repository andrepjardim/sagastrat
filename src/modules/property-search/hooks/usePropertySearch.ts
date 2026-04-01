import { useState, useEffect, useCallback, useRef } from "react";
import { useProperties } from "@/core/hooks";
import { getParishes, getCertificateByPropertyId } from "@/core/services";
import type { SceCertificate } from "@/core/services";
import { getLastSession, saveSession } from "@/core/services/sessionService";
import { useAppStore } from "@/core/store";
import type { PropertyFilters, Parish, Property } from "@/core/types";
import type { AppSession, SessionState } from "@/core/services/sessionService";

const MADEIRA_CENTER: [number, number] = [32.7607, -16.9595];
const MADEIRA_ZOOM = 10;

export function usePropertySearch() {
  const [parishes, setParishes] = useState<Parish[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<string | null>(null);

  // Map position state (tracked from map events)
  const [mapCenter, setMapCenter] =
    useState<[number, number]>(MADEIRA_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(MADEIRA_ZOOM);

  // Session state
  const [pendingSession, setPendingSession] = useState<AppSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  const { mapLayer, setMapLayer } = useAppStore();

  const { data, total, loading, error, filters, applyFilters, loadAll } =
    useProperties();

  // Track initial center/zoom for map restore (separate from live tracking)
  const [initialCenter, setInitialCenter] =
    useState<[number, number]>(MADEIRA_CENTER);
  const [initialZoom, setInitialZoom] = useState<number>(MADEIRA_ZOOM);
  // Use a key to force re-mount MapContainer when restoring a session
  const [mapKey, setMapKey] = useState(0);

  // Flag to avoid triggering session check on first load
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void loadAll();
    getParishes().then(setParishes).catch(console.error);

    getLastSession()
      .then((session) => {
        if (session) setPendingSession(session);
      })
      .catch(console.error)
      .finally(() => setSessionChecked(true));
  }, [loadAll]);

  const updateFilter = useCallback(
    (patch: Partial<PropertyFilters>) => {
      applyFilters({ ...filters, ...patch });
    },
    [filters, applyFilters],
  );

  const clearFilters = useCallback(() => {
    applyFilters({});
  }, [applyFilters]);

  const handleMapCenterChange = useCallback(
    (center: [number, number], zoom: number) => {
      setMapCenter(center);
      setMapZoom(zoom);
    },
    [],
  );

  function resumeSession(session: AppSession) {
    const s = session.state;
    applyFilters(s.filters);
    setMapLayer(s.mapLayer);
    setSelectedProperty(s.selectedPropertyId);
    setInitialCenter(s.mapCenter);
    setInitialZoom(s.mapZoom);
    setMapCenter(s.mapCenter);
    setMapZoom(s.mapZoom);
    // Force re-mount of MapContainer to apply new center/zoom
    setMapKey((k) => k + 1);
    setPendingSession(null);
  }

  function dismissSession() {
    setPendingSession(null);
  }

  async function handleSaveSession(name: string) {
    const state: SessionState = {
      filters,
      mapCenter,
      mapZoom,
      mapLayer,
      selectedPropertyId: selectedProperty,
    };
    await saveSession(name, state);
  }

  // ── Detail sheet state ──────────────────────────────────────────────────────
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);
  const [linkedCertificate, setLinkedCertificate] =
    useState<SceCertificate | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const openDetail = useCallback((property: Property) => {
    setDetailProperty(property);
    setLinkedCertificate(null);
    setDetailOpen(true);
    // Fetch linked certificate in background
    getCertificateByPropertyId(property.id)
      .then((cert) => setLinkedCertificate(cert))
      .catch(console.error);
  }, []);

  const closeDetail = useCallback(() => {
    setDetailOpen(false);
  }, []);

  const currentSessionState: SessionState = {
    filters,
    mapCenter,
    mapZoom,
    mapLayer,
    selectedPropertyId: selectedProperty,
  };

  return {
    properties: data,
    total,
    loading,
    error,
    filters,
    parishes,
    selectedProperty,
    setSelectedProperty,
    updateFilter,
    clearFilters,
    // map
    mapKey,
    initialCenter,
    initialZoom,
    onMapCenterChange: handleMapCenterChange,
    // detail sheet
    detailProperty,
    linkedCertificate,
    detailOpen,
    openDetail,
    closeDetail,
    // session
    pendingSession,
    sessionChecked,
    resumeSession,
    dismissSession,
    handleSaveSession,
    currentSessionState,
  };
}
