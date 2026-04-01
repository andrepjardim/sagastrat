import { create } from "zustand";
import mitt from "mitt";
import type { User } from "@supabase/supabase-js";
import type { Parish } from "../types";

export type AppEvents = {
  "property:created": { id: string };
  "property:updated": { id: string };
  "property:deleted": { id: string };
  "map:marker-click": { propertyId: string };
  "auth:signed-in": { user: User };
  "auth:signed-out": undefined;
};

export const eventBus = mitt<AppEvents>();

interface AppState {
  currentUser: User | null;
  activeParishes: Parish[];
  sidebarOpen: boolean;
  theme: "light" | "dark";
  mapLayer: string;
  setCurrentUser: (user: User | null) => void;
  setActiveParishes: (parishes: Parish[]) => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: "light" | "dark") => void;
  setMapLayer: (layer: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currentUser: null,
  activeParishes: [],
  sidebarOpen: true,
  theme: "light",
  mapLayer: "osm-standard",
  setCurrentUser: (user) => set({ currentUser: user }),
  setActiveParishes: (parishes) => set({ activeParishes: parishes }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setTheme: (theme) => set({ theme }),
  setMapLayer: (layer) => set({ mapLayer: layer }),
}));
