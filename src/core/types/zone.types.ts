import type { Database } from "./database.types";

export type Zone = Database["public"]["Tables"]["zones"]["Row"];
export type ZoneInsert = Database["public"]["Tables"]["zones"]["Insert"];
export type ZoneUpdate = Database["public"]["Tables"]["zones"]["Update"];

export type Route = Database["public"]["Tables"]["routes"]["Row"];
export type RouteInsert = Database["public"]["Tables"]["routes"]["Insert"];
export type RouteUpdate = Database["public"]["Tables"]["routes"]["Update"];

export type Consultant = Database["public"]["Tables"]["consultants"]["Row"];
export type ConsultantInsert = Database["public"]["Tables"]["consultants"]["Insert"];

export type ZoneStatus =
  | "por_prospectar"
  | "em_prospeccao"
  | "prospectada"
  | "em_pausa";

export const ZONE_STATUSES: { value: ZoneStatus; label: string; color: string }[] = [
  { value: "por_prospectar", label: "Por Prospectar", color: "#7a7e94" },
  { value: "em_prospeccao", label: "Em Prospecção", color: "#4ac8f0" },
  { value: "prospectada", label: "Prospectada", color: "#4af0a0" },
  { value: "em_pausa", label: "Em Pausa", color: "#f5b942" },
];

export const ZONE_COLORS = [
  "#3b82f6",
  "#ef4444",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#f97316",
  "#64748b",
];

export interface Waypoint {
  lat: number;
  lng: number;
  label?: string;
  property_id?: string;
}
