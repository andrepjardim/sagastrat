import type { Database } from "./database.types";

export type Property = Database["public"]["Tables"]["properties"]["Row"];
export type PropertyInsert = Database["public"]["Tables"]["properties"]["Insert"];
export type PropertyUpdate = Database["public"]["Tables"]["properties"]["Update"];

export type PropertyType = Database["public"]["Enums"]["property_type"];
export type PropertyStatus = Database["public"]["Enums"]["property_status"];
export type PipelineStage = Database["public"]["Enums"]["pipeline_stage"];
export type EnergyClass = Database["public"]["Enums"]["energy_class"];

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: "apartamento", label: "Apartamento" },
  { value: "moradia", label: "Moradia" },
  { value: "terreno", label: "Terreno" },
  { value: "comercial", label: "Comercial" },
  { value: "garagem", label: "Garagem" },
  { value: "outro", label: "Outro" },
];

export const PROPERTY_STATUSES: { value: PropertyStatus; label: string }[] = [
  { value: "disponivel", label: "Disponível" },
  { value: "reservado", label: "Reservado" },
  { value: "vendido", label: "Vendido" },
  { value: "arrendado", label: "Arrendado" },
  { value: "retirado", label: "Retirado" },
];

export const PIPELINE_STAGES: {
  value: PipelineStage;
  label: string;
  color: string;
}[] = [
  { value: "prospecto", label: "Prospecto", color: "#7a7e94" },
  { value: "contactado", label: "Contactado", color: "#4ac8f0" },
  { value: "reuniao", label: "Reunião marcada", color: "#f5e642" },
  { value: "negociacao", label: "Em negociação", color: "#f5b942" },
  { value: "angariado", label: "Angariado", color: "#4af0a0" },
  { value: "perdido", label: "Perdido", color: "#f55c42" },
  { value: "nao_angariavel", label: "Não Angariável", color: "#888888" },
];

export const ENERGY_CLASSES: {
  value: EnergyClass;
  label: string;
  color: string;
}[] = [
  { value: "A+", label: "A+", color: "#00c96e" },
  { value: "A", label: "A", color: "#52d162" },
  { value: "B", label: "B", color: "#a3d954" },
  { value: "B-", label: "B-", color: "#c4e044" },
  { value: "C", label: "C", color: "#f5e642" },
  { value: "D", label: "D", color: "#f5b942" },
  { value: "E", label: "E", color: "#f58c42" },
  { value: "F", label: "F", color: "#f55c42" },
  { value: "G", label: "G", color: "#d62b2b" },
  { value: "N/D", label: "N/D", color: "#888888" },
];

export interface PropertyFilters {
  parish_id?: string;
  type?: PropertyType;
  status?: PropertyStatus;
  pipeline?: PipelineStage;
  energy_class?: EnergyClass;
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  areaMax?: number;
  search?: string;
}

export interface PaginatedProperties {
  data: Property[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
