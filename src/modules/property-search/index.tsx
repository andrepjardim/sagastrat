import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, BookmarkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterPanel } from "./components/FilterPanel";
import { PropertyList } from "./components/PropertyList";
import { PropertyMap } from "./components/PropertyMap";
import { PropertyDetailDrawer } from "./components/PropertyDetailDrawer";
import { LayerSwitcher } from "./components/LayerSwitcher";
import { SessionBanner } from "./components/SessionBanner";
import { SaveSessionSheet } from "./components/SaveSessionSheet";
import { usePropertySearch } from "./hooks/usePropertySearch";

export default function PropertySearchModule() {
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);

  const {
    properties,
    total,
    loading,
    filters,
    parishes,
    selectedProperty,
    setSelectedProperty,
    updateFilter,
    clearFilters,
    mapKey,
    initialCenter,
    initialZoom,
    onMapCenterChange,
    // detail drawer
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
  } = usePropertySearch();

  return (
    <div className="flex h-full flex-col">
      {/* Session resume banner */}
      {sessionChecked && pendingSession && (
        <SessionBanner
          session={pendingSession}
          onResume={() => resumeSession(pendingSession)}
          onDismiss={dismissSession}
        />
      )}

      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b shrink-0">
        <h1 className="text-lg font-semibold">Imóveis</h1>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSheetOpen(true)}
          >
            <BookmarkIcon className="h-4 w-4 mr-1" />
            Sessões
          </Button>
          <Button size="sm" onClick={() => navigate("/properties/new")}>
            <Plus className="h-4 w-4 mr-1" />
            Novo
          </Button>
        </div>
      </div>

      {/* Main 3-column layout */}
      <div className="flex flex-1 min-h-0">
        {/* A. Filters column */}
        <FilterPanel
          filters={filters}
          parishes={parishes}
          onUpdate={updateFilter}
          onClear={clearFilters}
          collapsed={filtersCollapsed}
          onToggleCollapse={() => setFiltersCollapsed((v) => !v)}
        />

        {/* B. Property results list */}
        <div className="w-80 shrink-0 border-r flex flex-col min-h-0">
          <PropertyList
            properties={properties}
            total={total}
            loading={loading}
            selectedId={selectedProperty}
            onSelect={setSelectedProperty}
          />
        </div>

        {/* C. Map area (fills remaining space) + D/E. Detail drawer overlays here */}
        <div className="flex-1 relative min-w-0">
          <PropertyMap
            key={mapKey}
            properties={properties}
            parishes={parishes}
            selectedId={selectedProperty}
            onMarkerClick={setSelectedProperty}
            onOpenDetail={openDetail}
            initialCenter={initialCenter}
            initialZoom={initialZoom}
            onCenterChange={onMapCenterChange}
          />
          <LayerSwitcher />

          {/* Detail drawer — absolute inside map area, overlays from right */}
          <PropertyDetailDrawer
            property={detailProperty}
            certificate={linkedCertificate}
            parishes={parishes}
            open={detailOpen}
            onClose={closeDetail}
          />
        </div>
      </div>

      {/* Session save/load sheet (portal-based, separate concern) */}
      <SaveSessionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        currentState={currentSessionState}
        onSave={handleSaveSession}
        onLoad={resumeSession}
      />
    </div>
  );
}
