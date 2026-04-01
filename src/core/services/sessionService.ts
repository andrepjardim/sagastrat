import { supabase } from "./supabase";
import type { PropertyFilters } from "../types";

export interface SessionState {
  filters: PropertyFilters;
  mapCenter: [number, number];
  mapZoom: number;
  mapLayer: string;
  selectedPropertyId: string | null;
}

export interface AppSession {
  id: string;
  user_id: string;
  name: string;
  state: SessionState;
  created_at: string;
}

export async function saveSession(
  name: string,
  state: SessionState,
): Promise<AppSession> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("sessions")
    .insert({ user_id: user.id, name, state: state as never })
    .select()
    .single();

  if (error) throw error;
  return { ...data, state: data.state as unknown as SessionState };
}

export async function getLastSession(): Promise<AppSession | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("sessions")
    .select()
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return { ...data, state: data.state as unknown as SessionState };
}

export async function getSessions(): Promise<AppSession[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("sessions")
    .select()
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error || !data) return [];
  return data.map((d) => ({
    ...d,
    state: d.state as unknown as SessionState,
  }));
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await supabase.from("sessions").delete().eq("id", id);
  if (error) throw error;
}
