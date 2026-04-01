import { useState, useEffect, useCallback, useRef } from "react";
import {
  getCertificates,
  getCertificateStats,
  getDistinctMunicipalities,
  getDistinctParishes,
  importCertAsProperty,
} from "@/core/services";
import type { SceCertificate, CertFilter, CertificateStats } from "@/core/services";

const PAGE_SIZE = 50;

export function useCertificates() {
  const [certs, setCerts] = useState<SceCertificate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [stats, setStats] = useState<CertificateStats | null>(null);
  const [municipalities, setMunicipalities] = useState<string[]>([]);
  const [parishes, setParishes] = useState<string[]>([]);
  const [filters, setFilters] = useState<CertFilter>({});
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Importing state: map of certId → "loading" | "done" | "error"
  const [importState, setImportState] = useState<Record<string, "loading" | "done" | "error">>({});

  const filtersRef = useRef(filters);
  const loadingMoreRef = useRef(false);
  filtersRef.current = filters;

  async function loadStats() {
    try {
      const s = await getCertificateStats();
      setStats(s);
    } catch {
      // non-blocking
    }
  }

  async function loadData(currentPage: number, currentFilters: CertFilter) {
    const { data, total: t } = await getCertificates(currentFilters, currentPage, PAGE_SIZE);
    return { data, total: t };
  }

  // Initial load
  useEffect(() => {
    setLoading(true);
    Promise.all([
      loadData(0, {}),
      getCertificateStats(),
      getDistinctMunicipalities(),
    ])
      .then(([{ data, total: t }, s, m]) => {
        setCerts(data);
        setTotal(t);
        setStats(s);
        setMunicipalities(m);
        setLastRefreshed(new Date());
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Reload parishes when municipality filter changes
  useEffect(() => {
    getDistinctParishes(filters.municipality)
      .then(setParishes)
      .catch(() => {});
  }, [filters.municipality]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [{ data, total: t }, s] = await Promise.all([
        loadData(0, filtersRef.current),
        getCertificateStats(),
      ]);
      setCerts(data);
      setTotal(t);
      setPage(0);
      setStats(s);
      setLastRefreshed(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao actualizar");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const updateFilter = useCallback(
    (key: keyof CertFilter, value: CertFilter[keyof CertFilter]) => {
      setFilters((prev) => {
        const next = { ...prev, [key]: value };
        // clear parish when municipality changes
        if (key === "municipality") delete next.parish_name;
        // remove undefined keys
        if (!value) delete next[key];
        return next;
      });
    },
    [],
  );

  // Reload when filters change (after initial mount)
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setLoading(true);
    setPage(0);
    loadData(0, filters)
      .then(({ data, total: t }) => {
        setCerts(data);
        setTotal(t);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current) return;
    const nextPage = page + 1;
    if (certs.length >= total) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const { data } = await loadData(nextPage, filtersRef.current);
      setCerts((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...data.filter((c) => !seen.has(c.id))];
      });
      setPage(nextPage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar mais");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [page, certs.length, total]);

  const clearFilters = useCallback(() => setFilters({}), []);

  const importCert = useCallback(async (cert: SceCertificate) => {
    setImportState((s) => ({ ...s, [cert.id]: "loading" }));
    try {
      await importCertAsProperty(cert);
      setImportState((s) => ({ ...s, [cert.id]: "done" }));
      setCerts((prev) =>
        prev.map((c) =>
          c.id === cert.id ? { ...c, imported_at: new Date().toISOString() } : c,
        ),
      );
      loadStats();
    } catch {
      setImportState((s) => ({ ...s, [cert.id]: "error" }));
    }
  }, []);

  /** Called when ManualPlacer successfully geocodes a cert — updates local list & stats */
  const updateCertCoords = useCallback((id: string, lat: number, lng: number) => {
    setCerts((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, lat, lng, geocoded_at: new Date().toISOString(), geocode_failed: false }
          : c,
      ),
    );
    loadStats();
  }, []);

  return {
    certs,
    total,
    loading,
    refreshing,
    loadingMore,
    stats,
    municipalities,
    parishes,
    filters,
    lastRefreshed,
    error,
    importState,
    refresh,
    updateFilter,
    clearFilters,
    loadMore,
    importCert,
    updateCertCoords,
  };
}
