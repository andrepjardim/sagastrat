# MIPA 2.0 — Progress

## Session 1 — 2026-03-30

### What was built

#### Project scaffold
- Tauri v2 app created with React + TypeScript template via `npm create tauri-app@latest`
- All dependencies installed:
  - `tailwindcss @tailwindcss/vite` (v4, configured with Vite plugin)
  - `shadcn/ui` (initialized — uses Base UI, not Radix UI)
  - `@supabase/supabase-js` `zustand` `mitt`
  - `react-router-dom@6`
  - `leaflet react-leaflet @types/leaflet`
  - `react-window@2 @types/react-window` (v2 API — uses `List` not `FixedSizeList`)
  - `react-virtualized-auto-sizer` (v2 API — uses `renderProp` not `children`)
- shadcn components added: button, badge, card, input, label, select, separator, sheet, sidebar, skeleton, tooltip, slider

#### Core layer (`/src/core/`)
- `services/supabase.ts` — singleton Supabase client
- `services/propertyService.ts` — getProperties (paginated, filtered), getPropertyById, createProperty, updateProperty, deleteProperty
- `services/authService.ts` — signIn, signOut, getSession
- `services/parishService.ts` — getParishes
- `types/database.types.ts` — full Database type with all tables and enums
- `types/property.types.ts` — Property, PropertyInsert, PropertyUpdate, PropertyFilters, PaginatedProperties; constants: PROPERTY_TYPES, PROPERTY_STATUSES, PIPELINE_STAGES, ENERGY_CLASSES (with PT labels and colors from MIPA 1.0)
- `types/parishes.types.ts` — Parish type; MADEIRA_MUNICIPALITIES list
- `store/appStore.ts` — Zustand store with mitt EventBus (currentUser, activeParishes, sidebarOpen, theme)
- `hooks/useProperties.ts` — paginated property hook with filter/load/loadMore
- `utils/formatters.ts` — formatPrice (pt-PT, EUR), formatArea, formatDate, formatBedrooms
- `utils/validators.ts` — isValidMadeiraCoords (bounds: lat 32.3–33.1, lng -17.3 to -16.4), isValidEmail, isValidPrice, isValidArea
- `utils/calculations.ts` — pricePerSqm, distanceKm (Haversine)

#### App shell
- `moduleRegistry.ts` — Phase 1 modules registered (property-search, property-detail, property-crud-new, property-crud-edit)
- `App.tsx` — BrowserRouter + AuthGuard (Supabase session check) + AppLayout (collapsible sidebar + Suspense lazy routes)
- `pages/LoginPage.tsx` — Email/password login form with Supabase auth

#### Modules (Phase 1)
- `modules/property-search/` — Complete:
  - `FilterPanel.tsx` — all filter fields (search, parish, type, status, pipeline, energy class, price range, area range) using shadcn components
  - `PropertyCard.tsx` — virtualized card with pipeline badge and energy class chip
  - `PropertyList.tsx` — react-window v2 `List` with `AutoSizer` renderProp, fixed height 120px rows
  - `PropertyMap.tsx` — Leaflet/OpenStreetMap, SVG energy-class markers, FlyTo on selection, Popup with detail link
  - `hooks/usePropertySearch.ts` — orchestrates filters + parishes load + selection state
  - `index.tsx` — 3-panel layout: FilterPanel | PropertyList | PropertyMap
- `modules/property-detail/` — Full read-only detail view with all fields, badges, edit/back navigation
- `modules/property-crud/` — Full create/edit/delete form with all fields; confirm on delete

#### Infrastructure
- `src-tauri/tauri.conf.json` — app name "MIPA 2.0", identifier "pt.mipa.app", window 1280×800 min, updater plugin configured
- `src-tauri/Cargo.toml` — tauri-plugin-updater and tauri-plugin-notification added
- `.github/workflows/release.yml` — builds Windows (.exe), macOS (universal), Linux (.AppImage) on `v*` tag push; uploads to GitHub Release; uses TAURI_SIGNING_PRIVATE_KEY secret
- `.env.example` — VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
- `.gitignore` — .env, src-tauri/target/ added

### Supabase tables to create manually

Run these in the Supabase SQL editor:

```sql
-- Parishes (static, seed from MIPA 1.0 data)
create table parishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  municipality text not null,
  region text not null default 'Madeira',
  polygon jsonb
);

-- Agents (linked to Supabase auth users)
create table agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  name text not null,
  phone text,
  photo_url text,
  created_at timestamptz not null default now()
);

-- Properties
create table properties (
  id uuid primary key default gen_random_uuid(),
  ref text,
  title text not null,
  description text,
  type text not null,
  status text not null default 'disponivel',
  pipeline text not null default 'prospecto',
  price numeric,
  area numeric,
  bedrooms integer,
  bathrooms integer,
  energy_class text,
  address text,
  locality text,
  parish_id uuid references parishes(id),
  lat double precision,
  lng double precision,
  photos jsonb,
  agent_id uuid references agents(id),
  owner_name text,
  owner_contact text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger properties_updated_at
  before update on properties
  for each row execute function update_updated_at();

-- RLS (enable after setting up auth)
alter table properties enable row level security;
alter table parishes enable row level security;
alter table agents enable row level security;

-- Basic read policies (adjust per role requirements)
create policy "Authenticated users can read properties"
  on properties for select to authenticated using (true);
create policy "Authenticated users can manage properties"
  on properties for all to authenticated using (true);
create policy "Anyone can read parishes"
  on parishes for select to authenticated using (true);
create policy "Authenticated users can read agents"
  on agents for select to authenticated using (true);
```

### Pending tasks

- [ ] Seed parishes table with all 54 Madeira parishes (names, municipalities, polygons from `inspiration/MIPA_prototipo/js/freguesias_ram.js`)
- [ ] Generate Tauri updater signing key pair: `npx tauri signer generate` — add public key to tauri.conf.json, private key to GitHub Secrets as `TAURI_SIGNING_PRIVATE_KEY`
- [ ] Add GitHub Secrets: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
- [ ] Create GitHub repo and push code
- [ ] Test `npm run tauri dev` once Supabase project is created and .env is filled

### Known issues / notes

- shadcn uses **Base UI** (not Radix UI) in the latest version. Base UI `Select.onValueChange` passes `string | null` (not just `string`) — all handlers guard against null with `v && ...`
- react-window v2 API: `List` replaces `FixedSizeList`; row component receives `{ index, style, ariaAttributes }` — no children pattern
- react-virtualized-auto-sizer v2 API: uses `renderProp` prop instead of `children`
- Tauri updater public key in `tauri.conf.json` is currently empty string — must be filled before building for release

---

## Session 2 — 2026-03-30

### What was built

#### `property-search` module — completed

**Map layers** (`src/modules/property-search/mapLayers.ts` + `LayerSwitcher.tsx`):
- 6 tile options, all free/no API key:
  - OSM Standard — `tile.openstreetmap.org`
  - OSM Detalhado — CARTO Voyager
  - Claro — CartoDB Positron
  - Escuro — CartoDB DarkMatter
  - Satélite — ESRI World Imagery
  - Satélite + Nomes — ESRI World Imagery + Reference overlay (two TileLayers)
- `LayerSwitcher.tsx` — floating panel (absolute, z-1000) overlaid on map, top-right
- Selected layer stored in Zustand `appStore` (`mapLayer` string, default `"osm-standard"`)
- `PropertyMap.tsx` updated: `ActiveTileLayer` inner component reads from store, renders correct TileLayer(s). `MapCenterTracker` inner component uses `useMapEvents` to track pan/zoom via callback

**Session save/load** (`src/core/services/sessionService.ts` + UI components):
- `SessionState`: filters, mapCenter, mapZoom, mapLayer, selectedPropertyId
- `sessionService.ts` — `saveSession`, `getLastSession`, `getSessions`, `deleteSession` via Supabase `sessions` table
- `SessionBanner.tsx` — dismissible top banner shown on load when last session found ("Retomar / Nova sessão")
- `SaveSessionSheet.tsx` — right Sheet: save with name, list saved sessions (load/delete)
- `usePropertySearch.ts` updated: tracks mapCenter/mapZoom, checks last session on mount, `resumeSession` applies all state + forces `MapContainer` re-mount via key
- `index.tsx` updated: renders banner + "Sessões" button + wires `mapKey`/`initialCenter`/`initialZoom` props

#### Supabase — new table needed

Run in SQL editor:
```sql
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  name text not null,
  state jsonb not null,
  created_at timestamptz not null default now()
);

alter table sessions enable row level security;

create policy "Users manage own sessions"
  on sessions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
```

### Next session starting point

**Continue with Phase 1 completion:**
1. Seed the `parishes` table from `inspiration/MIPA_prototipo/js/freguesias_ram.js`
2. Test the full property-search module end-to-end with real Supabase data
3. Add Leaflet marker clustering (`leaflet.markercluster`) for >100 properties
4. Implement property photo upload via Supabase Storage in `property-crud`

---

## Session 3 — 2026-03-31

### What was built

#### `sce-scraper` module — complete

**Rust backend (`src-tauri/src/sce_scraper.rs`):**
- `SceClient` — Tauri managed state: persistent `reqwest::Client` with cookie jar (avoids CORS and session loss between pages)
- `sce_init()` — GET initial SCE page with browser-like headers; returns raw HTML
- `sce_post(form_params)` — POST form data (search + page navigation); returns raw HTML
- `sce_reset()` — Rebuilds the cookie jar to start a clean session for each municipality search
- `nominatim_geocode(query)` — Queries Nominatim OSM with `MIPA/2.0` User-Agent; returns `Option<{lat, lng, display_name}>`
- `Cargo.toml` updated: added `reqwest = { version = "0.12", features = ["cookies","json","gzip"] }` and `tokio = { version = "1", features = ["full"] }`

**Supabase (`supabase/migrations/001_sce_certificates.sql`):**
```sql
create table sce_certificates (
  id uuid primary key, certificate_number text unique not null,
  energy_class, document_type, address, locality, parish_name, municipality,
  issue_date, validity_date, expert_number, conservatory, property_number,
  matricial_article, fraction, cert_status,
  lat double precision, lng double precision,
  geocoded_at timestamptz, geocode_failed boolean,
  property_id uuid references properties(id),
  imported_at timestamptz, scraped_by uuid, scraped_at timestamptz
);
```
- RLS enabled with authenticated-user policy
- Indexes on parish_name, energy_class, imported_at, geocoded_at
- `database.types.ts` updated with full `sce_certificates` Row/Insert/Update types

**Core service (`src/core/services/sceService.ts`):**
- `insertCertificates(certs, userId)` — bulk upsert in batches of 50, dedupes on `certificate_number`, returns `{inserted, skipped}`
- `getCertificates(filter, page, limit)` — paginated query with filters (municipality, parish, energy class, not_imported, not_geocoded)
- `updateGeocode(id, lat, lng)` / `markGeocodeFailed(id)` — geocoding result storage
- `importCertAsProperty(cert)` — creates a `properties` row from a certificate and back-links it via `property_id`

**HTML parser (`src/modules/sce-scraper/scrapeParser.ts`):**
- `parseInitPage(html)` — extracts hidden fields, municipality/parish `<select>` options, and whether results are already on page
- `parseResultPage(html)` — extracts certificates from `div[id^="div_SCE"]`, total pages from pagination buttons, carries forward hidden fields
- `buildSearchParams(hiddenFields, municipality, parish)` — constructs POST body for initial search
- `buildPageNavParams(hiddenFields, page)` — constructs POST body for ASP.NET page navigation

**Hooks:**
- `useScraper.ts` — step machine (`select → scraping → preview → import`), manages targets list, orchestrates multi-municipality pagination with 500ms–1s polite delay between pages, cancel support
- `useGeocoder.ts` — enforces 1 req/s Nominatim rate limit, calls `nominatim_geocode` Tauri command, updates Supabase rows as it goes

**UI components:**
- `ParishSelector.tsx` — dual select (municipality → parish) populated from real SCE dropdowns; badge list of selected targets with remove
- `ScrapeProgress.tsx` — two-level progress (overall targets + current page within target)
- `CertificateTable.tsx` — react-window `List` (virtualized, 40px rows) for preview of 100s of certificates; energy class colored chip
- `ImportPanel.tsx` — summary → save to `sce_certificates` → geocoding progress → optional "create property drafts" → done summary

**Module wizard (`src/modules/sce-scraper/index.tsx`):**
- 4-step wizard: Select → Scraping → Preview → Import
- Step indicator in header
- Cloudflare/anti-bot notice pointing to Python scraper fallback
- Registered at `/sce-scraper` in `moduleRegistry.ts`; Globe icon added to App.tsx `ICON_MAP`

### Supabase table to create manually

Run `supabase/migrations/001_sce_certificates.sql` in the SQL editor.

### Known issues / notes

- SCE.pt uses Cloudflare Turnstile anti-bot on its search form. `reqwest` with browser-like headers will work for plain GET/POST in many sessions, but may receive HTTP 403/503 if Cloudflare challenges. The UI shows a warning and points to the Python scraper as fallback.
- SCE select IDs (`ceConcelho`, `ceFreguesia`) were inferred from common Portuguese gov site patterns; verify against actual site HTML and update `parseInitPage()` if they differ.
- ASP.NET hidden field names (`__VIEWSTATE`, `__EVENTVALIDATION`) are extracted dynamically from each page response — no hardcoding.
- Nominatim rate limit: strictly 1.1 s between requests (enforced in `useGeocoder.ts`).

### Next session starting point

**Phase 1 remaining:**
1. Seed the `parishes` table from `inspiration/MIPA_prototipo/js/freguesias_ram.js`
2. Add photo upload to `property-crud` via Supabase Storage
3. Begin `sce-appraisers` module (scrape certified appraisers from SCE, store in `appraisers` table)

---

## Session 4 — 2026-04-01

### What was built

#### `zones` module — complete

**Supabase (`supabase/migrations/002_zones_routes.sql`):**
- `consultants` table (minimal — full module is Phase 2): id, nome, email, telefone, foto_url, ativo
- `zones` table: id, name, geojson (jsonb), color, status, consultant_id, created_at, updated_at; auto-updated_at trigger; RLS enabled
- `routes` table: id, zone_id (cascade delete), name, waypoints (jsonb `Waypoint[]`), consultant_id, scheduled_date; RLS enabled
- Indexes on zones.consultant_id, zones.status, routes.zone_id

**Types (`src/core/types/zone.types.ts`):**
- `Zone`, `ZoneInsert`, `ZoneUpdate`, `Route`, `RouteInsert`, `RouteUpdate`, `Consultant`, `ConsultantInsert`
- `ZoneStatus` union + `ZONE_STATUSES` array (with color per status)
- `ZONE_COLORS` — 10 preset colors
- `Waypoint` interface: `{ lat, lng, label?, property_id? }`
- `database.types.ts` updated with `consultants`, `zones`, `routes` table types

**Core service (`src/core/services/zoneService.ts`):**
- `getZones`, `createZone`, `updateZone`, `deleteZone`
- `getRoutes(zoneId)`, `createRoute`, `updateRoute`, `deleteRoute`
- `getConsultants`, `createConsultant`

**Hook (`src/modules/zones/hooks/useZones.ts`):**
- Loads zones + consultants on mount; reloads routes when selectedZoneId changes
- `drawMode` / `pendingGeojson` state machine for polygon draw flow
- Full CRUD callbacks for zones and routes

**UI components:**
- `ZoneMap.tsx` — Leaflet MapContainer with GeoJSON polygon overlays (click to select, color + fill opacity reflects selection); `DrawControl` inner component uses `useMap()`, creates `L.FeatureGroup`, mounts `L.Control.Draw` with polygon-only toolbar, emits drawn geometry as GeoJSON
- `ZoneList.tsx` — scrollable sidebar list; colored swatch, status badge, edit/delete buttons
- `ZoneFormSheet.tsx` — right Sheet; fields: name, color (10 preset circles), status select, consultant select; handles both create (with pendingGeojson) and edit
- `RouteEditor.tsx` — collapsible route list per zone; create/delete routes; expand route to see/add/remove ordered waypoints (lat+lng+label)

**Module (`src/modules/zones/index.tsx`):**
- 3-panel layout: ZoneList sidebar | ZoneMap | (optional) ZoneDetailPanel when zone selected
- Draw mode banner with inline color picker and cancel button
- After drawing: ZoneFormSheet opens with pendingGeojson
- Zone detail panel: shows zone info + status badge + RouteEditor
- Registered at `/zones` with `Map` icon in moduleRegistry and App.tsx ICON_MAP

**Dependency added:** `leaflet-draw @types/leaflet-draw`

### Supabase tables to create manually

Run `supabase/migrations/002_zones_routes.sql` in the SQL editor.

### Next session starting point

**Phase 1 remaining:**
1. Seed the `parishes` table from `inspiration/MIPA_prototipo/js/freguesias_ram.js`
2. Add photo upload to `property-crud` via Supabase Storage
3. `sce-appraisers` module

**Phase 2 remaining:**
- `consultants` full module (import CSV, list, edit)
- `dashboard` module (KPI cards, funnel, alerts)

---

## Session 5 — 2026-04-01

### What was built

#### `sce-scraper` → `sce-certificates` module — refactored

The scraping wizard was removed entirely. The module now reads data from the Supabase `sce_certificates` table (populated externally by the user's own tools). Geocoding functionality is preserved.

**`src/core/services/sceService.ts` — updated:**
- Added `geocode_failed` filter option to `CertFilter`
- Added `getCertificateStats()` — counts total, geocoded, pending, failed, imported via 5 parallel Supabase queries
- Added `getDistinctMunicipalities()` and `getDistinctParishes(municipality?)` — distinct values for filter dropdowns

**`src/modules/sce-certificates/` — new module:**
- `hooks/useCertificates.ts` — loads paginated data from Supabase on mount; refresh on demand; filter-driven reload; load-more pagination; per-certificate import state
- `components/FilterBar.tsx` — municipality / parish / energy class dropdowns + boolean toggle pills (não importados, sem geocode, geocode falhado)
- `components/StatsBar.tsx` — total, geocoded %, pending, failed, imported %
- `components/CertificatesTable.tsx` — virtualized table (react-window) with geocode/import status icons and per-row "Importar" action
- `index.tsx` — header with last-refresh timestamp + Actualizar button; geocoding progress banner (from GeocoderProvider); stats bar; filter bar; table + load-more footer

**Module registered at `/sce-certificates` with `Award` icon.**
**Old `/sce-scraper` module is orphaned but not deleted (files remain in `src/modules/sce-scraper/`).**

### Next session starting point

**Phase 1 remaining:**
1. Seed the `parishes` table
2. Photo upload in `property-crud`
3. `sce-appraisers` module

---

## Session 6 — 2026-04-01

### What was built

#### `dashboard` module — complete

**Dependency added:** `recharts@3.x`

**Core service (`src/core/services/dashboardService.ts`):**
- `getDashboardStats()` — parallel Supabase count queries:
  - total properties, properties without geocode
  - sce_certificates total, expired (`validity_date < today`), expiring in 30 days, without geocode
  - pipeline counts per stage (7 queries)
  - energy class counts from `sce_certificates` (10 queries)
- `getAlertsData()` — fetches up to 50 expired + 50 expiring-soon cert rows (with address/parish/energy_class) + properties without geocode count
- `getConsultantStats()` — loads consultants + zones + routes, aggregates zones_total, zones_active, routes_total per consultant client-side
- `getZonesOverview()` — loads zones + consultants + routes, joins client-side
- `subscribeToAlerts(onUpdate)` — Supabase Realtime channel on `sce_certificates` + `properties` tables; returns channel for cleanup

**Hook (`src/modules/dashboard/hooks/useDashboard.ts`):**
- Fetches all 4 data sources in parallel on mount
- Supabase Realtime subscription auto-refreshes with 2s debounce on bulk changes
- `refresh()` for manual reload; separate `loading` / `refreshing` states

**UI components:**
- `KpiCards.tsx` — 4 cards: Imóveis carregados, SCE Certificados, A expirar (30 dias), Certificados expirados; skeleton while loading
- `EnergyClassChart.tsx` — Recharts `BarChart` with `Cell` coloring per energy class, custom tooltip
- `LeadgenFunnel.tsx` — Recharts horizontal `BarChart` (layout="vertical") for funnel stages; lost/non-targetable shown as footnotes
- `ConsultantStats.tsx` — table: nome | zonas | em prospecção | rotas
- `AlertsPanel.tsx` — 3 sections: no-geocode (with "Geocodificar" CTA), expired certs list, expiring-soon list; each cert row links to property detail if `property_id` set
- `ZonesOverview.tsx` — table: zona | estado (colored badge) | consultor | rotas

**Module (`src/modules/dashboard/index.tsx`):**
- Header: LayoutDashboard icon + last-refresh timestamp + Actualizar button + green Wifi dot
- Layout: KPI row → charts row (2-col grid) → alerts + consultants row → zones table
- Registered at `/dashboard` with `LayoutDashboard` icon in moduleRegistry + App.tsx ICON_MAP

### Next session starting point

**Phase 1 remaining:**
1. Seed the `parishes` table
2. Photo upload in `property-crud`
3. `sce-appraisers` module

**Phase 2 remaining:**
- `consultants` full module (import CSV, list, edit)

---

## Session 7 — 2026-04-01

### What was built

#### `property-search` module — list/map sync + detail drawer

**Problem:** Property list and map were disconnected. Clicking a card did nothing on the map. Pin popups showed minimal data and "Ver detalhes" navigated away to a full page. Perito was buried in notes.

**Fixes applied:**

1. **List → Map sync**
   - Clicking a property card selects it, flies the map to its pin, and programmatically opens its popup
   - Each marker is now its own `PropertyMarker` component with a `useRef` that calls `openPopup()` when `isSelected` becomes true
   - Selected pin uses a larger icon (38×48) with a white ring, elevated via `zIndexOffset: 1000`

2. **Map → List sync**
   - Clicking a pin calls `onMarkerClick` → sets `selectedProperty` → highlights the card in the sidebar (existing `ring-2 ring-primary`)

3. **Rich popup content**
   - Popup now shows: title, full address + locality, parish + municipality, ref, certificate number, price, area, energy class badge, pipeline badge, status badge, perito (dedicated field), issue date, expiry date
   - Certificate data (perito, cert number, dates) parsed from the `notes` field pattern established by `importCertAsProperty`

4. **"Ver mais info" → detail drawer (no navigation)**
   - Removed all `useNavigate` / page navigation from map popups and property cards
   - "Ver mais info" button opens a right-side `Sheet` (drawer) inside the module
   - `PropertyDetailSheet.tsx` — new component showing:
     - Badges row (energy class, pipeline, status, property type)
     - Price, area, bedrooms, bathrooms
     - Full address, parish, coordinates
     - SCE Certificate section: number, energy class, **perito as dedicated field**, document type, issue date, validity date, matricial article, fraction
     - Owner section (if present)
     - Description, notes, timestamps
   - Certificate data fetched from `sce_certificates` table via new `getCertificateByPropertyId()` service call; falls back to parsing `notes` field

5. **Perito as dedicated field**
   - Displayed in both popup and detail sheet as its own labeled field ("Perito: XXX")
   - Never buried in notes — extracted from linked certificate or parsed from notes pattern

**New files:**
- `src/modules/property-search/components/PropertyDetailSheet.tsx`

**Modified files:**
- `src/core/services/sceService.ts` — added `getCertificateByPropertyId(propertyId)`
- `src/core/services/index.ts` — exported new function
- `src/modules/property-search/components/PropertyMap.tsx` — extracted `PropertyMarker` component, `makeIcon` (normal + selected), rich popup, `onOpenDetail` prop replacing navigation
- `src/modules/property-search/components/PropertyCard.tsx` — removed `useNavigate` and double-click navigation
- `src/modules/property-search/hooks/usePropertySearch.ts` — added `detailProperty`, `linkedCertificate`, `detailOpen`, `openDetail`, `closeDetail` state/callbacks
- `src/modules/property-search/index.tsx` — passes `parishes` and `onOpenDetail` to `PropertyMap`, renders `PropertyDetailSheet`

---

## Session 8 — 2026-04-01

### What was built

#### `property-search` module — full layout and interaction refactor

**Problem:** The module had overlapping UI patterns — the detail drawer used a portal-based `Sheet` that overlaid the entire app, the popup was too heavy with duplicate info, the list didn't scroll to the selected property when a pin was clicked, and the z-index hierarchy was inconsistent.

**Changes applied:**

1. **Layout refactored to clean 3-column structure**
   - `index.tsx` restructured: Header bar (top) → 3-column body: FilterPanel | PropertyList (w-80) | Map area (flex-1, relative)
   - FilterPanel and PropertyList are now direct siblings of the map container, not nested inside extra wrapper divs
   - The map area div has `relative` positioning so the detail drawer can be absolutely positioned within it

2. **Detail drawer replaced: portal Sheet → positioned panel**
   - **Deleted:** `PropertyDetailSheet.tsx` (portal-based `Sheet` component) — no longer imported
   - **Created:** `PropertyDetailDrawer.tsx` — absolutely positioned panel (`absolute top-0 right-0 bottom-0 w-[400px] z-40`) inside the map area container
   - The drawer slides in from the right over the map only, never overlapping filters or property list
   - Has its own close button, scrollable content area, and proper header
   - Scrolls to top when a new property is opened
   - Shows all required fields: title, ref, badges, price, area, bedrooms, bathrooms, full address, parish/municipality, coordinates, SCE certificate section (number, energy class, perito, document type, issue/validity dates, matricial article, fraction), owner section, description, notes, timestamps

3. **Popup trimmed to lightweight preview**
   - Removed price and area from popup (available in drawer)
   - Kept: title, ref, address, parish, energy class badge, pipeline badge, status badge, perito, issue/expiry dates, "Ver mais info" button
   - Reduced `maxWidth` from 320 to 280

4. **Bidirectional list/map sync improved**
   - **List → Map:** Clicking a card sets `selectedProperty`, which triggers `FlyToSelected` (flies map to pin) and `PropertyMarker` (opens popup programmatically via `useEffect` + `markerRef.openPopup()`)
   - **Map → List:** Clicking a pin sets `selectedProperty`, which triggers `PropertyList` to scroll the selected card into view via `listRef.scrollToRow({ index, align: "smart" })`
   - `FlyToSelected` now tracks `prevIdRef` to avoid re-flying to the same property on unrelated re-renders
   - `FlyToSelected` uses `Math.max(currentZoom, 15)` to avoid zooming out when already zoomed in

5. **Z-index hierarchy cleaned up**
   - `MapContainer`: `z-0`
   - `LayerSwitcher`: `z-30` (was `z-9999`)
   - `PropertyDetailDrawer`: `z-40`
   - `SaveSessionSheet`: removed explicit `z-9999` override (uses Sheet component's built-in `z-50`)
   - Leaflet popup z-index is scoped within MapContainer and doesn't conflict

6. **State management**
   - `selectedProperty` (string | null) is the single source of truth for selection — shared by list, map, and drawer
   - `detailOpen` (boolean) controls drawer visibility independently of selection
   - `detailProperty` + `linkedCertificate` hold the drawer's data
   - Closing the drawer does not deselect the pin/card
   - Clicking a new pin/card while drawer is open requires clicking "Ver mais info" again to update the drawer (drawer shows the property it was explicitly opened for)

**New files:**
- `src/modules/property-search/components/PropertyDetailDrawer.tsx`

**Modified files:**
- `src/modules/property-search/index.tsx` — restructured layout, replaced `PropertyDetailSheet` with `PropertyDetailDrawer` inside map area container
- `src/modules/property-search/components/PropertyMap.tsx` — trimmed popup content, added `prevIdRef` to `FlyToSelected`, set `z-0` on MapContainer
- `src/modules/property-search/components/PropertyList.tsx` — added `listHandleRef` + `scrollToRow` to auto-scroll list on pin click
- `src/modules/property-search/components/LayerSwitcher.tsx` — z-index from `z-9999` to `z-30`
- `src/modules/property-search/components/SaveSessionSheet.tsx` — removed `z-9999` override

**Orphaned file (not deleted, still unused):**
- `src/modules/property-search/components/PropertyDetailSheet.tsx`

### QA checklist — property-search module

- [ ] **List → Map sync:** Click a property card in the list → map flies to its pin and opens the popup
- [ ] **Map → List sync:** Click a pin on the map → the matching card in the list highlights and scrolls into view
- [ ] **Popup content:** Popup shows title, ref, address, parish, energy class, pipeline, status, perito, dates, "Ver mais info" button — no price/area in popup
- [ ] **"Ver mais info" → Drawer:** Clicking "Ver mais info" opens the detail drawer on the right side, overlaying only the map area
- [ ] **Drawer content:** Drawer shows all fields: title, ref, badges, price, area, bedrooms, bathrooms, address, parish, coordinates, certificate section (number, class, perito, doc type, dates, matricial article, fraction), owner, description, notes, timestamps
- [ ] **Drawer does not break layout:** Filters and list remain visible and usable while the drawer is open
- [ ] **Drawer close:** Clicking the X closes the drawer; the pin/card remain selected
- [ ] **Selection change:** Clicking a different pin/card updates the highlight and map focus; the drawer stays showing the previous property until "Ver mais info" is clicked again
- [ ] **Filters work:** Changing filters updates both the list and the map pins
- [ ] **Layer switcher:** Layer switcher appears above the map but below the drawer, functions correctly
- [ ] **Session save/load:** "Sessões" button opens the session sheet (portal-based, overlays everything), save/load/resume work correctly
- [ ] **No page navigation:** No clicks inside the module navigate to a different page (except "Novo" button which goes to property-crud)
- [ ] **Empty state:** With no results, the list shows "Nenhum imóvel encontrado" and the map has no pins
- [ ] **Scroll performance:** List with 50+ properties scrolls smoothly (react-window virtualization)

### Next session starting point

**Phase 1 remaining:**
1. Seed the `parishes` table
2. Photo upload in `property-crud`
3. `sce-appraisers` module

**Phase 2 remaining:**
- `consultants` full module (import CSV, list, edit)
