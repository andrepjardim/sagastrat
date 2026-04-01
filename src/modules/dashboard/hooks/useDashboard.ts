import { useEffect, useRef, useState } from "react";
import {
  getDashboardStats,
  getAlertsData,
  getConsultantStats,
  getZonesOverview,
  subscribeToAlerts,
  type DashboardStats,
  type AlertsData,
  type ConsultantStat,
  type ZoneRow,
} from "@/core/services/dashboardService";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface DashboardState {
  stats: DashboardStats | null;
  alerts: AlertsData | null;
  consultantStats: ConsultantStat[];
  zonesOverview: ZoneRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastRefreshed: Date | null;
  refresh: () => void;
}

export function useDashboard(): DashboardState {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [alerts, setAlerts] = useState<AlertsData | null>(null);
  const [consultantStats, setConsultantStats] = useState<ConsultantStat[]>([]);
  const [zonesOverview, setZonesOverview] = useState<ZoneRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function fetchAll(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [s, a, cs, zo] = await Promise.all([
        getDashboardStats(),
        getAlertsData(),
        getConsultantStats(),
        getZonesOverview(),
      ]);
      setStats(s);
      setAlerts(a);
      setConsultantStats(cs);
      setZonesOverview(zo);
      setLastRefreshed(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // Debounced realtime handler — avoid flooding on bulk inserts
  function onRealtimeUpdate() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchAll(true), 2000);
  }

  useEffect(() => {
    fetchAll();

    channelRef.current = subscribeToAlerts(onRealtimeUpdate);

    return () => {
      if (channelRef.current) channelRef.current.unsubscribe();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return {
    stats,
    alerts,
    consultantStats,
    zonesOverview,
    loading,
    refreshing,
    error,
    lastRefreshed,
    refresh: () => fetchAll(true),
  };
}
