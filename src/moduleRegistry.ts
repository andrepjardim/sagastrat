import { lazy } from "react";

export const moduleRegistry = {
  "property-search": {
    component: lazy(() => import("./modules/property-search")),
    path: "/properties",
    label: "Imóveis",
    icon: "Home",
  },
  "property-crud-new": {
    component: lazy(() => import("./modules/property-crud")),
    path: "/properties/new",
    label: "Novo Imóvel",
    icon: "Plus",
    hideFromNav: true,
  },
  "property-detail": {
    component: lazy(() => import("./modules/property-detail")),
    path: "/properties/:id",
    label: "Detalhes",
    icon: "FileText",
    hideFromNav: true,
  },
  "property-crud-edit": {
    component: lazy(() => import("./modules/property-crud")),
    path: "/properties/:id/edit",
    label: "Editar Imóvel",
    icon: "Pencil",
    hideFromNav: true,
  },
  "sce-certificates": {
    component: lazy(() => import("./modules/sce-certificates")),
    path: "/sce-certificates",
    label: "SCE Certificados",
    icon: "Award",
  },
  zones: {
    component: lazy(() => import("./modules/zones")),
    path: "/zones",
    label: "Zonas",
    icon: "Map",
  },
  dashboard: {
    component: lazy(() => import("./modules/dashboard")),
    path: "/dashboard",
    label: "Dashboard",
    icon: "LayoutDashboard",
  },
} as const;

export type ModuleKey = keyof typeof moduleRegistry;
