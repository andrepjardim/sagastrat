import { supabase } from "./supabase";
import type {
  Property,
  PropertyInsert,
  PropertyUpdate,
  PropertyFilters,
  PaginatedProperties,
} from "../types";

export async function getProperties(
  filters: PropertyFilters = {},
  page = 1,
  limit = 50,
): Promise<PaginatedProperties> {
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from("properties")
    .select("*", { count: "exact" })
    .range(from, to)
    .order("created_at", { ascending: false });

  if (filters.parish_id) query = query.eq("parish_id", filters.parish_id);
  if (filters.type) query = query.eq("type", filters.type);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.pipeline) query = query.eq("pipeline", filters.pipeline);
  if (filters.energy_class) query = query.eq("energy_class", filters.energy_class);
  if (filters.priceMin != null) query = query.gte("price", filters.priceMin);
  if (filters.priceMax != null) query = query.lte("price", filters.priceMax);
  if (filters.areaMin != null) query = query.gte("area", filters.areaMin);
  if (filters.areaMax != null) query = query.lte("area", filters.areaMax);
  if (filters.search) {
    query = query.or(
      `title.ilike.%${filters.search}%,address.ilike.%${filters.search}%,ref.ilike.%${filters.search}%`,
    );
  }

  const { data, error, count } = await query;

  if (error) throw error;

  const total = count ?? 0;
  return {
    data: data ?? [],
    total,
    page,
    limit,
    hasMore: from + limit < total,
  };
}

export async function getPropertyById(id: string): Promise<Property> {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createProperty(payload: PropertyInsert): Promise<Property> {
  const { data, error } = await supabase
    .from("properties")
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProperty(
  id: string,
  payload: PropertyUpdate,
): Promise<Property> {
  const { data, error } = await supabase
    .from("properties")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProperty(id: string): Promise<void> {
  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) throw error;
}
