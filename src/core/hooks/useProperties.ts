import { useState, useCallback } from "react";
import { getProperties } from "../services";
import type { Property, PropertyFilters, PaginatedProperties } from "../types";

interface UsePropertiesState {
  data: Property[];
  total: number;
  page: number;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
}

export function useProperties(initialFilters: PropertyFilters = {}) {
  const [state, setState] = useState<UsePropertiesState>({
    data: [],
    total: 0,
    page: 1,
    hasMore: false,
    loading: false,
    error: null,
  });
  const [filters, setFilters] = useState<PropertyFilters>(initialFilters);

  const load = useCallback(
    async (page = 1, newFilters?: PropertyFilters) => {
      const activeFilters = newFilters ?? filters;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const result: PaginatedProperties = await getProperties(
          activeFilters,
          page,
          50,
        );
        setState((s) => ({
          ...s,
          data: page === 1 ? result.data : [...s.data, ...result.data],
          total: result.total,
          page: result.page,
          hasMore: result.hasMore,
          loading: false,
        }));
      } catch (err) {
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : "Erro ao carregar imóveis",
        }));
      }
    },
    [filters],
  );

  /** Load every page sequentially, accumulating all results. */
  const loadAll = useCallback(
    async (newFilters?: PropertyFilters) => {
      const activeFilters = newFilters ?? filters;
      setState((s) => ({ ...s, loading: true, error: null, data: [], page: 1, hasMore: false }));
      const accumulated: Property[] = [];
      let page = 1;
      try {
        while (true) {
          const result: PaginatedProperties = await getProperties(activeFilters, page, 50);
          accumulated.push(...result.data);
          setState((s) => ({
            ...s,
            data: accumulated.slice(),
            total: result.total,
            page: result.page,
            hasMore: result.hasMore,
            loading: result.hasMore,
          }));
          if (!result.hasMore) break;
          page++;
        }
      } catch (err) {
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : "Erro ao carregar imóveis",
        }));
      }
    },
    [filters],
  );

  const applyFilters = useCallback(
    (newFilters: PropertyFilters) => {
      setFilters(newFilters);
      void loadAll(newFilters);
    },
    [loadAll],
  );

  const loadMore = useCallback(() => {
    if (state.hasMore && !state.loading) {
      load(state.page + 1);
    }
  }, [state.hasMore, state.loading, state.page, load]);

  return { ...state, filters, load, loadAll, applyFilters, loadMore };
}
