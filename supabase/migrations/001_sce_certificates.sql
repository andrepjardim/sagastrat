-- Migration 001: SCE certificates staging table
-- Run in Supabase SQL editor

create table if not exists sce_certificates (
  id                 uuid        primary key default gen_random_uuid(),
  certificate_number text        unique not null,
  energy_class       text,
  document_type      text,
  address            text,
  locality           text,
  parish_name        text,
  municipality       text,
  issue_date         text,
  validity_date      text,
  expert_number      text,
  conservatory       text,
  property_number    text,
  matricial_article  text,
  fraction           text,
  cert_status        text,
  -- geocoding result
  lat                double precision,
  lng                double precision,
  geocoded_at        timestamptz,
  geocode_failed     boolean not null default false,
  -- import tracking
  property_id        uuid references properties(id) on delete set null,
  imported_at        timestamptz,
  -- audit
  scraped_by         uuid references auth.users(id),
  scraped_at         timestamptz not null default now()
);

alter table sce_certificates enable row level security;

create policy "Authenticated users can read sce_certificates"
  on sce_certificates for select to authenticated using (true);

create policy "Authenticated users can manage sce_certificates"
  on sce_certificates for all to authenticated using (true);

-- Index for quick lookups by parish/municipality
create index sce_certificates_parish_idx  on sce_certificates (parish_name);
create index sce_certificates_energy_idx  on sce_certificates (energy_class);
create index sce_certificates_import_idx  on sce_certificates (imported_at);
create index sce_certificates_geocode_idx on sce_certificates (geocoded_at);
