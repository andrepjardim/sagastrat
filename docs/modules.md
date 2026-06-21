# MIPA 2.0 Modules

## Phase 1 — Core (build first)

| Module            | Path                                  | Description                                    |
| ----------------- | ------------------------------------- | ---------------------------------------------- |
| `property-search` | /properties                           | list, filter by parish/type/price, Leaflet map |
| `property-detail` | /properties/:id                       | full property sheet, photos, location          |
| `property-crud`   | /properties/new, /properties/:id/edit | create/edit/delete property                    |

## Phase 2 — Operations

| Module   | Path    | Description                     |
| -------- | ------- | ------------------------------- |
| `agenda` | /agenda | schedule visits, calendar view  |
| `leads`  | /leads  | contacts and interested parties |

## Phase 3 — Analytics

| Module      | Path     | Description                     |
| ----------- | -------- | ------------------------------- |
| `dashboard` | /        | KPIs, charts, business overview |
| `reports`   | /reports | exportable reports              |

## Phase 4 — Finance

| Module          | Path             | Description            |
| --------------- | ---------------- | ---------------------- |
| `mortgage-calc` | /tools/mortgage  | mortgage simulator     |
| `valuation`     | /tools/valuation | market value estimator |

## Supabase tables needed (Phase 1)

- properties: id, ref, title, description, type, status, price, area, bedrooms, bathrooms, parish_id, location (lat/lng), photos (jsonb), created_at, updated_at
- parishes: id, name, municipality, region
- agents: id, user_id (fk auth.users), name, phone, photo_url
