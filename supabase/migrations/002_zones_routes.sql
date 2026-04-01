-- Consultants (minimal — full module is Phase 2)
create table consultants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text,
  telefone text,
  foto_url text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Zones
create table zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  geojson jsonb not null,
  color text not null default '#3b82f6',
  status text not null default 'por_prospectar',
  consultant_id uuid references consultants(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Routes (ordered waypoints within a zone)
create table routes (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references zones(id) on delete cascade,
  name text not null,
  waypoints jsonb not null default '[]',
  consultant_id uuid references consultants(id),
  scheduled_date date,
  created_at timestamptz not null default now()
);

-- Auto-update updated_at for zones (reuses function from migration 001)
create trigger zones_updated_at
  before update on zones
  for each row execute function update_updated_at();

-- Indexes
create index zones_consultant_id_idx on zones(consultant_id);
create index zones_status_idx on zones(status);
create index routes_zone_id_idx on routes(zone_id);

-- RLS
alter table consultants enable row level security;
alter table zones enable row level security;
alter table routes enable row level security;

create policy "Authenticated users can manage consultants"
  on consultants for all to authenticated using (true);
create policy "Authenticated users can manage zones"
  on zones for all to authenticated using (true);
create policy "Authenticated users can manage routes"
  on routes for all to authenticated using (true);
