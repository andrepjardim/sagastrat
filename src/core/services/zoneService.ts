import { supabase } from "./supabase";
import type {
  Zone,
  ZoneInsert,
  ZoneUpdate,
  Route,
  RouteInsert,
  RouteUpdate,
  Consultant,
  ConsultantInsert,
} from "../types/zone.types";

// ── Zones ────────────────────────────────────────────────────────────────────

export async function getZones(): Promise<Zone[]> {
  const { data, error } = await supabase
    .from("zones")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createZone(zone: ZoneInsert): Promise<Zone> {
  const { data, error } = await supabase
    .from("zones")
    .insert(zone)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateZone(id: string, update: ZoneUpdate): Promise<Zone> {
  const { data, error } = await supabase
    .from("zones")
    .update(update)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteZone(id: string): Promise<void> {
  const { error } = await supabase.from("zones").delete().eq("id", id);
  if (error) throw error;
}

// ── Routes ───────────────────────────────────────────────────────────────────

export async function getRoutes(zoneId: string): Promise<Route[]> {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .eq("zone_id", zoneId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createRoute(route: RouteInsert): Promise<Route> {
  const { data, error } = await supabase
    .from("routes")
    .insert(route)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateRoute(id: string, update: RouteUpdate): Promise<Route> {
  const { data, error } = await supabase
    .from("routes")
    .update(update)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRoute(id: string): Promise<void> {
  const { error } = await supabase.from("routes").delete().eq("id", id);
  if (error) throw error;
}

// ── Consultants ───────────────────────────────────────────────────────────────

export async function getConsultants(): Promise<Consultant[]> {
  const { data, error } = await supabase
    .from("consultants")
    .select("*")
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return data ?? [];
}

export async function createConsultant(c: ConsultantInsert): Promise<Consultant> {
  const { data, error } = await supabase
    .from("consultants")
    .insert(c)
    .select()
    .single();
  if (error) throw error;
  return data;
}
