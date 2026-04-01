import type { Database } from "./database.types";

export type Parish = Database["public"]["Tables"]["parishes"]["Row"];

export const MADEIRA_MUNICIPALITIES = [
  "Calheta",
  "Câmara de Lobos",
  "Funchal",
  "Machico",
  "Ponta do Sol",
  "Porto Moniz",
  "Ribeira Brava",
  "Santa Cruz",
  "Santana",
  "São Vicente",
  "Porto Santo",
] as const;

export type MadeiraMunicipality = (typeof MADEIRA_MUNICIPALITIES)[number];
