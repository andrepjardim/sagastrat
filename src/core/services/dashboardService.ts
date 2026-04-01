import { supabase } from "./supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { PIPELINE_STAGES, ENERGY_CLASSES } from "../types/property.types";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface PipelineCount {
  stage: string;
  label: string;
  color: string;
  count: number;
}

export interface EnergyCount {
  class: string;
  label: string;
  color: string;
  count: number;
}

export interface AlertCert {
  id: string;
  certificate_number: string;
  address: string | null;
  parish_name: string | null;
  energy_class: string | null;
  validity_date: string | null;
  property_id: string | null;
}

export interface ConsultantStat {
  id: string;
  nome: string;
  zones_total: number;
  zones_active: number;
  routes_total: number;
}

export interface ZoneRow {
  id: string;
  name: string;
  status: string;
  color: string;
  consultant_nome: string | null;
  routes_total: number;
}

export interface DashboardStats {
  total_properties: number;
  properties_no_geocode: number;
  pipeline_counts: PipelineCount[];
  energy_counts: EnergyCount[];
  certs_total: number;
  certs_expired: number;
  certs_expiring_30: number;
  certs_no_geocode: number;
}

export interface AlertsData {
  expired: AlertCert[];
  expiring_soon: AlertCert[];
  no_geocode_count: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function in30DaysIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

// ── Dashboard stats (initial load) ───────────────────────────────────────────

export async function getDashboardStats(): Promise<DashboardStats> {
  const today = todayIso();
  const in30 = in30DaysIso();

  // Run all counts in parallel
  const [
    totalProps,
    noGeoProps,
    certsTotal,
    certsExpired,
    certsExpiring,
    certsNoGeo,
    ...pipelineCounts
  ] = await Promise.all([
    // total properties
    supabase
      .from("properties")
      .select("*", { count: "exact", head: true }),

    // properties without geocode
    supabase
      .from("properties")
      .select("*", { count: "exact", head: true })
      .is("lat", null),

    // sce_certificates total
    supabase
      .from("sce_certificates")
      .select("*", { count: "exact", head: true }),

    // expired certs
    supabase
      .from("sce_certificates")
      .select("*", { count: "exact", head: true })
      .lt("validity_date", today),

    // expiring in 30 days
    supabase
      .from("sce_certificates")
      .select("*", { count: "exact", head: true })
      .gte("validity_date", today)
      .lte("validity_date", in30),

    // certs without geocode
    supabase
      .from("sce_certificates")
      .select("*", { count: "exact", head: true })
      .is("lat", null)
      .eq("geocode_failed", false),

    // pipeline counts — one query per stage
    ...PIPELINE_STAGES.map((s) =>
      supabase
        .from("properties")
        .select("*", { count: "exact", head: true })
        .eq("pipeline", s.value)
    ),
  ]);

  // Energy class counts from sce_certificates
  const energyResults = await Promise.all(
    ENERGY_CLASSES.map((e) =>
      supabase
        .from("sce_certificates")
        .select("*", { count: "exact", head: true })
        .eq("energy_class", e.value)
    )
  );

  const pipeline_counts: PipelineCount[] = PIPELINE_STAGES.map((s, i) => ({
    stage: s.value,
    label: s.label,
    color: s.color,
    count: pipelineCounts[i].count ?? 0,
  }));

  const energy_counts: EnergyCount[] = ENERGY_CLASSES.map((e, i) => ({
    class: e.value,
    label: e.label,
    color: e.color,
    count: energyResults[i].count ?? 0,
  })).filter((e) => e.count > 0);

  return {
    total_properties: totalProps.count ?? 0,
    properties_no_geocode: noGeoProps.count ?? 0,
    pipeline_counts,
    energy_counts,
    certs_total: certsTotal.count ?? 0,
    certs_expired: certsExpired.count ?? 0,
    certs_expiring_30: certsExpiring.count ?? 0,
    certs_no_geocode: certsNoGeo.count ?? 0,
  };
}

// ── Alerts data (list of actual records) ─────────────────────────────────────

export async function getAlertsData(): Promise<AlertsData> {
  const today = todayIso();
  const in30 = in30DaysIso();

  const [expired, expiring, noGeo] = await Promise.all([
    supabase
      .from("sce_certificates")
      .select("id, certificate_number, address, parish_name, energy_class, validity_date, property_id")
      .lt("validity_date", today)
      .order("validity_date", { ascending: true })
      .limit(50),

    supabase
      .from("sce_certificates")
      .select("id, certificate_number, address, parish_name, energy_class, validity_date, property_id")
      .gte("validity_date", today)
      .lte("validity_date", in30)
      .order("validity_date", { ascending: true })
      .limit(50),

    supabase
      .from("properties")
      .select("*", { count: "exact", head: true })
      .is("lat", null),
  ]);

  return {
    expired: (expired.data ?? []) as AlertCert[],
    expiring_soon: (expiring.data ?? []) as AlertCert[],
    no_geocode_count: noGeo.count ?? 0,
  };
}

// ── Consultant stats ──────────────────────────────────────────────────────────

export async function getConsultantStats(): Promise<ConsultantStat[]> {
  const [consultants, zones, routes] = await Promise.all([
    supabase.from("consultants").select("id, nome").eq("ativo", true).limit(50),
    supabase.from("zones").select("id, consultant_id, status").limit(200),
    supabase.from("routes").select("id, consultant_id").limit(200),
  ]);

  const cs = consultants.data ?? [];
  const zs = zones.data ?? [];
  const rs = routes.data ?? [];

  return cs.map((c) => {
    const myZones = zs.filter((z) => z.consultant_id === c.id);
    const activeZones = myZones.filter((z) => z.status === "em_prospeccao");
    const myRoutes = rs.filter((r) => r.consultant_id === c.id);
    return {
      id: c.id,
      nome: c.nome,
      zones_total: myZones.length,
      zones_active: activeZones.length,
      routes_total: myRoutes.length,
    };
  });
}

// ── Zones overview ────────────────────────────────────────────────────────────

export async function getZonesOverview(): Promise<ZoneRow[]> {
  const [zones, consultants, routes] = await Promise.all([
    supabase
      .from("zones")
      .select("id, name, status, color, consultant_id")
      .order("name")
      .limit(100),
    supabase.from("consultants").select("id, nome").limit(50),
    supabase.from("routes").select("id, zone_id").limit(200),
  ]);

  const zs = zones.data ?? [];
  const cs = consultants.data ?? [];
  const rs = routes.data ?? [];

  const consultantMap = new Map(cs.map((c) => [c.id, c.nome]));

  return zs.map((z) => ({
    id: z.id,
    name: z.name,
    status: z.status,
    color: z.color,
    consultant_nome: z.consultant_id ? (consultantMap.get(z.consultant_id) ?? null) : null,
    routes_total: rs.filter((r) => r.zone_id === z.id).length,
  }));
}

// ── Realtime subscription ─────────────────────────────────────────────────────

export function subscribeToAlerts(onUpdate: () => void): RealtimeChannel {
  const channel = supabase
    .channel("dashboard-alerts")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "sce_certificates" },
      onUpdate
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "properties" },
      onUpdate
    )
    .subscribe();
  return channel;
}
