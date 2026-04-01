import type { CSSProperties } from "react";
import { useCallback, useRef, useEffect } from "react";
import { List } from "react-window";
import { AutoSizer } from "react-virtualized-auto-sizer";
import { Skeleton } from "@/components/ui/skeleton";
import { PropertyCard } from "./PropertyCard";
import type { Property } from "@/core/types";

interface PropertyListProps {
  properties: Property[];
  total: number;
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

interface ListHandle {
  readonly element: HTMLDivElement | null;
  scrollToRow(config: {
    align?: "auto" | "center" | "end" | "smart" | "start";
    behavior?: "auto" | "instant" | "smooth";
    index: number;
  }): void;
}

const ITEM_HEIGHT = 120;

export function PropertyList({
  properties,
  total,
  loading,
  selectedId,
  onSelect,
}: PropertyListProps) {
  const listHandleRef = useRef<ListHandle>(null);

  // Scroll to selected item when selection changes (e.g. from map pin click)
  useEffect(() => {
    if (!selectedId || !listHandleRef.current) return;
    const index = properties.findIndex((p) => p.id === selectedId);
    if (index >= 0) {
      listHandleRef.current.scrollToRow({ index, align: "smart" });
    }
  }, [selectedId, properties]);

  const RowComponent = useCallback(
    ({
      index,
      style,
    }: {
      index: number;
      style: CSSProperties;
      ariaAttributes: {
        "aria-posinset": number;
        "aria-setsize": number;
        role: "listitem";
      };
    }) => {
      const property = properties[index];
      if (!property) return null;
      return (
        <div style={{ ...style, padding: "4px 8px", boxSizing: "border-box" }}>
          <PropertyCard
            property={property}
            isSelected={selectedId === property.id}
            onSelect={onSelect}
          />
        </div>
      );
    },
    [properties, selectedId, onSelect],
  );

  if (loading && properties.length === 0) {
    return (
      <div className="p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!loading && properties.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
        <p className="text-sm">Nenhum imóvel encontrado</p>
        <p className="text-xs mt-1">Ajuste os filtros para ver resultados</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 text-xs text-muted-foreground border-b shrink-0">
        {total} imóvel{total !== 1 ? "s" : ""}
      </div>
      <div className="flex-1">
        <AutoSizer
          renderProp={({ height, width }) => (
            <List
              listRef={listHandleRef}
              style={{ height: height ?? 400, width: width ?? "100%" }}
              rowCount={properties.length}
              rowHeight={ITEM_HEIGHT}
              rowComponent={RowComponent}
              rowProps={{}}
            />
          )}
        />
      </div>
    </div>
  );
}
