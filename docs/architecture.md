# MIPA 2.0 Architecture

## Folder structure

src/
├── core/ # 100% framework-agnostic
│ ├── services/ # all Supabase calls
│ │ ├── propertyService.ts
│ │ ├── agendaService.ts
│ │ ├── authService.ts
│ │ └── index.ts
│ ├── hooks/ # business logic hooks
│ │ ├── useProperties.ts
│ │ ├── useAgenda.ts
│ │ └── index.ts
│ ├── store/ # Zustand stores
│ │ ├── appStore.ts
│ │ └── index.ts
│ ├── types/ # TypeScript types (from Supabase generated)
│ │ ├── database.types.ts
│ │ ├── property.types.ts
│ │ └── index.ts
│ └── utils/ # pure functions, no deps
│ ├── formatters.ts
│ ├── validators.ts
│ └── calculations.ts
│
├── modules/ # UI modules — lazy loaded
│ ├── property-search/
│ │ ├── index.tsx # public API of the module
│ │ ├── components/
│ │ ├── hooks/ # UI hooks (use core hooks internally)
│ │ └── routes.tsx
│ ├── property-detail/
│ ├── property-crud/
│ └── \_shared/ # UI components shared between modules
│ ├── ui/ # Shadcn base components
│ └── layout/
│
├── moduleRegistry.ts # registers all lazy modules
├── App.tsx # app-shell: router + providers
└── main.tsx

## moduleRegistry.ts pattern

```typescript
import { lazy } from "react";

export const moduleRegistry = {
  "property-search": {
    component: lazy(() => import("./modules/property-search")),
    path: "/properties",
    label: "Imóveis",
    icon: "Home",
  },
  agenda: {
    component: lazy(() => import("./modules/agenda")),
    path: "/agenda",
    label: "Agenda",
    icon: "Calendar",
  },
  // adding a new module = adding one entry here only
};
```

## Cross-module communication

1. Shared state: Zustand stores in /src/core/store/
2. Events: mitt EventBus instance exported from /src/core/store/appStore.ts
3. Navigation: React Router — modules use useNavigate()

## Supabase client (singleton)

```typescript
// src/core/services/supabase.ts
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../types/database.types";

export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);
```

## Tauri commands

- Use Tauri commands (Rust) only for OS-level tasks: file system, notifications, tray
- All business logic stays in /src/core/, never in Rust
