// Parses XLSX files produced by the APJ Python scraper (sce_scraper_v9.py).
// Column headers match exactly the COLUNAS list in the Python script.

import * as XLSX from "xlsx";
import type { ScrapedCertificate } from "./scrapeParser";

const COLUMN_MAP: Record<string, keyof ScrapedCertificate> = {
  "Nº Certificado":        "certificate_number",
  "Classe Energética":     "energy_class",
  "Tipo de Documento":     "document_type",
  "Morada / Localização":  "address",
  "Localidade":            "locality",
  "Freguesia":             "parish_name",
  "Concelho":              "municipality",
  "Data de Emissão":       "issue_date",
  "Data de Validade":      "validity_date",
  "Nº Perito Qualificado": "expert_number",
  "Conservatória":         "conservatory",
  "Sob o Nº":              "property_number",
  "Art. Matricial":        "matricial_article",
  "Fracção Autónoma":      "fraction",
  "Estado":                "cert_status",
};

const EMPTY_CERT = (): ScrapedCertificate => ({
  certificate_number: "N/D",
  energy_class:       "N/D",
  document_type:      "N/D",
  address:            "N/D",
  locality:           "N/D",
  parish_name:        "N/D",
  municipality:       "N/D",
  issue_date:         "N/D",
  validity_date:      "N/D",
  expert_number:      "N/D",
  conservatory:       "N/D",
  property_number:    "N/D",
  matricial_article:  "N/D",
  fraction:           "N/D",
  cert_status:        "N/D",
});

export async function parseXlsxFile(file: File): Promise<ScrapedCertificate[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

  return rows
    .map((row) => {
      const cert = EMPTY_CERT();
      for (const [header, field] of Object.entries(COLUMN_MAP)) {
        if (header in row) {
          const val = String(row[header] ?? "").trim();
          cert[field] = val || "N/D";
        }
      }
      return cert;
    })
    .filter((c) => c.certificate_number !== "N/D");
}
