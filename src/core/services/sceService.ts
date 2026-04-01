import { supabase } from "./supabase";
import type { Database } from "../types/database.types";

export type SceCertificate =
  Database["public"]["Tables"]["sce_certificates"]["Row"];
export type SceCertificateInsert =
  Database["public"]["Tables"]["sce_certificates"]["Insert"];

// ── insert ────────────────────────────────────────────────────────────────────

/**
 * Bulk-insert scraped certificates.
 * Skips duplicates (on certificate_number) via upsert with ignoreDuplicates.
 * Returns { inserted, skipped }.
 */
export async function insertCertificates(
  certs: SceCertificateInsert[],
  userId: string,
): Promise<{ inserted: number; skipped: number }> {
  if (certs.length === 0) return { inserted: 0, skipped: 0 };

  const rows = certs.map((c) => ({ ...c, scraped_by: userId }));

  // Split into batches of 50 (architecture rule: max 50 per request)
  const BATCH = 50;
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const { data, error } = await supabase
      .from("sce_certificates")
      .upsert(batch, {
        onConflict: "certificate_number",
        ignoreDuplicates: true,
      })
      .select("id");

    if (error) throw new Error(error.message);
    inserted += data?.length ?? 0;
    skipped += batch.length - (data?.length ?? 0);
  }

  return { inserted, skipped };
}

// ── query ─────────────────────────────────────────────────────────────────────

export interface CertFilter {
  municipality?: string;
  parish_name?: string;
  energy_class?: string;
  not_imported?: boolean;
  not_geocoded?: boolean;
  geocode_failed?: boolean;
}

export interface PaginatedCerts {
  data: SceCertificate[];
  total: number;
  hasMore: boolean;
}

export async function getCertificates(
  filter: CertFilter = {},
  page = 0,
  limit = 50,
): Promise<PaginatedCerts> {
  let query = supabase
    .from("sce_certificates")
    .select("*", { count: "exact" })
    .order("scraped_at", { ascending: false })
    .range(page * limit, (page + 1) * limit - 1);

  if (filter.municipality)
    query = query.eq("municipality", filter.municipality);
  if (filter.parish_name) query = query.eq("parish_name", filter.parish_name);
  if (filter.energy_class) query = query.eq("energy_class", filter.energy_class);
  if (filter.not_imported) query = query.is("imported_at", null);
  if (filter.not_geocoded) {
    query = query.is("geocoded_at", null).eq("geocode_failed", false);
  }
  if (filter.geocode_failed) {
    query = query.eq("geocode_failed", true);
  }

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);

  return {
    data: data ?? [],
    total: count ?? 0,
    hasMore: (count ?? 0) > (page + 1) * limit,
  };
}

/** Fetch every cert with geocode_failed = true (paginates internally). */
export async function getFailedGeocodeCertificates(): Promise<SceCertificate[]> {
  const all: SceCertificate[] = [];
  let page = 0;
  while (true) {
    const { data, error, count } = await supabase
      .from("sce_certificates")
      .select("*", { count: "exact" })
      .eq("geocode_failed", true)
      .order("scraped_at", { ascending: false })
      .range(page * 50, (page + 1) * 50 - 1);
    if (error) throw new Error(error.message);
    all.push(...(data ?? []));
    if (all.length >= (count ?? 0)) break;
    page++;
  }
  return all;
}

/** Fetch every cert not yet imported as a property (paginates internally). */
export async function getAllNotImportedCertificates(): Promise<SceCertificate[]> {
  const all: SceCertificate[] = [];
  let page = 0;
  while (true) {
    const { data, hasMore } = await getCertificates({ not_imported: true }, page, 50);
    all.push(...data);
    if (!hasMore) break;
    page++;
  }
  return all;
}

/** Fetch every non-geocoded cert from the DB (paginates internally). */
export async function getAllNonGeocodedCertificates(): Promise<SceCertificate[]> {
  const all: SceCertificate[] = [];
  let page = 0;
  while (true) {
    const { data, hasMore } = await getCertificates({ not_geocoded: true }, page, 50);
    all.push(...data);
    if (!hasMore) break;
    page++;
  }
  return all;
}

// ── geocode update ─────────────────────────────────────────────────────────────

export async function updateGeocode(
  id: string,
  lat: number,
  lng: number,
): Promise<void> {
  const { data: cert, error } = await supabase
    .from("sce_certificates")
    .update({ lat, lng, geocoded_at: new Date().toISOString(), geocode_failed: false })
    .eq("id", id)
    .select("property_id")
    .single();
  if (error) throw new Error(error.message);

  // Propagate coordinates to the linked property if one exists
  if (cert?.property_id) {
    const { error: propErr } = await supabase
      .from("properties")
      .update({ lat, lng })
      .eq("id", cert.property_id);
    if (propErr) throw new Error(propErr.message);
  }
}

export async function markGeocodeFailed(id: string): Promise<void> {
  const { error } = await supabase
    .from("sce_certificates")
    .update({ geocode_failed: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

// ── import to properties ───────────────────────────────────────────────────────

/**
 * Create a property record from a certificate and mark the cert as imported.
 * Returns the new property id.
 */
export async function importCertAsProperty(
  cert: SceCertificate,
): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: prop, error: propErr } = await supabase
    .from("properties")
    .insert({
      title: `SCE ${cert.certificate_number} — ${cert.address ?? cert.locality ?? cert.parish_name ?? ""}`,
      type: "apartamento", // default; user edits via property-crud
      status: "disponivel",
      pipeline: "prospecto",
      energy_class: cert.energy_class ?? null,
      address: cert.address ?? null,
      locality: cert.locality ?? null,
      lat: cert.lat ?? null,
      lng: cert.lng ?? null,
      notes: [
        `Certificado SCE: ${cert.certificate_number}`,
        cert.document_type ? `Tipo: ${cert.document_type}` : null,
        cert.issue_date ? `Emissão: ${cert.issue_date}` : null,
        cert.validity_date ? `Validade: ${cert.validity_date}` : null,
        cert.expert_number ? `Perito: ${cert.expert_number}` : null,
        cert.matricial_article ? `Art. Matricial: ${cert.matricial_article}` : null,
      ]
        .filter(Boolean)
        .join(" | "),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    .select("id")
    .single();

  if (propErr) throw new Error(propErr.message);

  const { error: certErr } = await supabase
    .from("sce_certificates")
    .update({ property_id: prop.id, imported_at: new Date().toISOString() })
    .eq("id", cert.id);

  if (certErr) throw new Error(certErr.message);
  return prop.id;
}

// ── lookup by property ────────────────────────────────────────────────────────

/** Return the SCE certificate linked to a given property, or null. */
export async function getCertificateByPropertyId(
  propertyId: string,
): Promise<SceCertificate | null> {
  const { data, error } = await supabase
    .from("sce_certificates")
    .select("*")
    .eq("property_id", propertyId)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

// ── stats & distinct values ───────────────────────────────────────────────────

export interface CertificateStats {
  total: number;
  geocoded: number;
  pending_geocode: number;
  geocode_failed: number;
  imported: number;
}

export async function getCertificateStats(): Promise<CertificateStats> {
  const [total, geocoded, pending, failed, imported] = await Promise.all([
    supabase.from("sce_certificates").select("*", { count: "exact", head: true }),
    supabase.from("sce_certificates").select("*", { count: "exact", head: true }).not("lat", "is", null),
    supabase.from("sce_certificates").select("*", { count: "exact", head: true }).is("geocoded_at", null).eq("geocode_failed", false),
    supabase.from("sce_certificates").select("*", { count: "exact", head: true }).eq("geocode_failed", true),
    supabase.from("sce_certificates").select("*", { count: "exact", head: true }).not("imported_at", "is", null),
  ]);
  return {
    total: total.count ?? 0,
    geocoded: geocoded.count ?? 0,
    pending_geocode: pending.count ?? 0,
    geocode_failed: failed.count ?? 0,
    imported: imported.count ?? 0,
  };
}

/** Distinct municipalities present in the sce_certificates table. */
export async function getDistinctMunicipalities(): Promise<string[]> {
  const { data, error } = await supabase
    .from("sce_certificates")
    .select("municipality")
    .not("municipality", "is", null)
    .limit(500);
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map((r) => r.municipality!))].sort();
}

/** Distinct parishes for a given municipality (or all if not specified). */
export async function getDistinctParishes(municipality?: string): Promise<string[]> {
  let query = supabase
    .from("sce_certificates")
    .select("parish_name")
    .not("parish_name", "is", null)
    .limit(500);
  if (municipality) query = query.eq("municipality", municipality);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map((r) => r.parish_name!))].sort();
}
