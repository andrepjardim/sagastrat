import { supabase } from "./supabase";
import type { Parish } from "../types";

export async function getParishes(): Promise<Parish[]> {
  const { data, error } = await supabase
    .from("parishes")
    .select("*")
    .order("municipality", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}
