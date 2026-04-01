import { useState, useRef, useEffect } from "react";
import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/core/store";
import { MAP_LAYERS } from "../mapLayers";

export function LayerSwitcher() {
  const [open, setOpen] = useState(false);
  const mapLayer = useAppStore((s) => s.mapLayer);
  const setMapLayer = useAppStore((s) => s.setMapLayer);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const activeLayer = MAP_LAYERS.find((l) => l.id === mapLayer) ?? MAP_LAYERS[0];

  return (
    <div
      ref={containerRef}
      className="absolute bottom-6 right-2 z-30 flex flex-col items-end gap-1"
    >
      {/* Layer list — shown when open */}
      {open && (
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-1 flex flex-col gap-0.5 min-w-32.5 mb-1">
          {MAP_LAYERS.map((layer) => (
            <button
              key={layer.id}
              onClick={() => {
                setMapLayer(layer.id);
                setOpen(false);
              }}
              className={cn(
                "text-xs px-2 py-1.5 rounded text-left whitespace-nowrap transition-colors",
                mapLayer === layer.id
                  ? "bg-blue-500 text-white font-medium"
                  : "text-gray-700 hover:bg-gray-100",
              )}
            >
              {layer.label}
            </button>
          ))}
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen((v) => !v)}
        title={`Camada: ${activeLayer.label}`}
        className={cn(
          "flex items-center gap-1.5 rounded-lg shadow-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
          open
            ? "bg-blue-500 text-white border-blue-500"
            : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50",
        )}
      >
        <Layers className="h-3.5 w-3.5 shrink-0" />
        {activeLayer.label}
      </button>
    </div>
  );
}
