# MIPA 2.0 — Complete Feature Specification

## Source of truth: derived from MIPA 1.0 (see @inspiration/ for reference code)

---

## MODULE: property-search (parcialmente feito — completar)

### Map layers (em falta)

- Leaflet layer control with 6 tile options:
  - OSM Standard (default)
  - OSM Detailed (Thunderforest OpenCycleMap or similar free)
  - Light (CartoDB Positron — free, no API key)
  - Dark (CartoDB DarkMatter — free, no API key)
  - Satellite (ESRI World Imagery — free tile URL)
  - Satellite + Labels (ESRI World Imagery + ESRI Reference overlay)
- Layer selection persists in session

### Session save/load (em falta)

- Save current state: active filters, map center/zoom, selected layer, open property
- Storage: Supabase table `sessions` (user_id, name, state jsonb, created_at)
- On app load: prompt "Retomar última sessão?" or "Abrir sessão guardada"
- Session manager: list of saved sessions, load or delete

---

## MODULE: sce-scraper (novo — em falta)

### SCE.pt scraper

- Target: https://www.sce.pt (certificados energéticos)
- Scrape by parish (freguesia): user selects parish → triggers scrape
- Extract per certificate:
  - Referência do certificado
  - Morada completa
  - Freguesia, Concelho, Distrito
  - Classe energética (A+ a F)
  - Tipo de imóvel
  - Área útil (m²)
  - Data de emissão e data de validade
  - Nome do perito avaliador + número de cédula
- Tauri backend (Rust): use reqwest crate for HTTP requests (no CORS issues)
- Progress bar during scrape
- Results preview before import

### Geocoding (em falta)

- After scrape/import: button "Geolocalizar todos"
- Use Nominatim API (OpenStreetMap — free, no key needed)
  - Endpoint: https://nominatim.openstreetmap.org/search?q={morada}&format=json
  - Rate limit: 1 request/second (required by Nominatim ToS)
  - Show progress: "Geolocalizando 1 de 450..."
- On success: store lat/lng in property record → pin appears on map
- On failure: mark as "sem coordenadas" → show in list for manual review

---

## MODULE: sce-appraisers (novo — em falta)

### Import appraisers from SCE.pt

- Scrape list of certified appraisers (peritos avaliadores) from SCE.pt
- Fields: nome, número de cédula, região, contacto (if available)
- Store in Supabase table `appraisers`
- Searchable list in the module
- Link appraiser to certificate in property record

---

## MODULE: zones (novo — em falta)

### Zone creation

- Draw zones on Leaflet map using Leaflet.draw (OSS plugin)
- Zone properties: name, color, assigned consultant, status
  (status options: "Por prospectar", "Em prospecção", "Prospectada", "Em pausa")
- Zones stored in Supabase table `zones` (id, name, geojson, color, consultant_id, status)
- Zones visible as overlays on the main map

### Routes within zones

- Inside each zone, create prospecting routes
- Route = ordered list of properties/addresses to visit
- Auto-suggest route based on properties within zone polygon
- Route properties: name, date, consultant, estimated duration
- Stored in Supabase table `routes` (id, zone_id, name, waypoints jsonb, consultant_id)

---

## MODULE: consultants (novo — em falta)

### Import and manage consultants

- Import from CSV: nome, email, telefone, zona atribuída
- Manual add/edit/delete
- Fields: id, nome, email, telefone, foto_url, zonas (array), ativo (boolean)
- Stored in Supabase table `consultants`
- Each consultant has stats (filled by dashboard module)

---

## MODULE: dashboard (novo — em falta)

### KPI cards

- Total imóveis carregados na sessão atual
- Total certificados por classe energética (A+, A, B, B-, C, D, E, F) — bar or donut chart
- Certificados a expirar em 30 dias — count + list
- Certificados expirados — count + list

### Leadgen funnel

- Stages: Identificado → Contactado → Interessado → Proposta → Fechado
- Count of properties per stage
- Visual funnel chart (Recharts OSS)

### Consultant stats

- Properties assigned per consultant
- Zones covered per consultant
- Activity this week (visits scheduled, leads contacted)

### Prospecting zones overview

- Table: zone name | status | consultant | total properties | properties contacted
- Color-coded by status

### Alerts panel

- ⚠️ Certificados expirados (list with property link)
- 🔔 A expirar em 30 dias (list with property link)
- 📍 Propriedades sem geolocalização (count + button "Geolocalizar agora")

---

## SUPABASE TABLES (complete list)

- properties (already partially defined)
- parishes (id, name, municipality, region)
- sessions (id, user_id, name, state jsonb, created_at)
- zones (id, name, geojson, color, status, consultant_id, created_at)
- routes (id, zone_id, name, waypoints jsonb, consultant_id, scheduled_date)
- consultants (id, nome, email, telefone, foto_url, ativo)
- appraisers (id, nome, cedula, regiao, contacto)
- leads (id, property_id, consultant_id, stage, notes, updated_at)
