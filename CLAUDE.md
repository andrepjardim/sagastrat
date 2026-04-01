# MIPA 2.0 — Real Estate Platform

## Stack (final, do not deviate)

- Desktop: Tauri v2 (Windows/Mac/Linux)
- Frontend: React 18 + Vite + TypeScript
- UI: Tailwind CSS + Shadcn/ui
- BaaS: Supabase (PostgreSQL + Auth + Storage + Realtime)
- State: Zustand (cross-module communication)
- Maps: Leaflet + OpenStreetMap
- Routing: React Router v6
- Distribution: GitHub Releases via GitHub Actions

## Architecture rules

- /src/core/ is framework-agnostic (no React imports) — future mobile reuse
- /src/modules/ contains all UI features as independent lazy-loaded modules
- Modules NEVER import from each other — only from /src/core/
- All lists >100 items MUST use react-window
- All API calls MUST be paginated (max 50 records)
- Supabase credentials in .env only, never hardcoded

## Full architecture spec: @docs/architecture.md

## Module list and contracts: @docs/modules.md

## Current progress: @docs/progress.md
