import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { parseXlsxFile } from "../xlsxParser";
import type { ScrapedCertificate } from "../scrapeParser";

interface Props {
  onLoad: (certs: ScrapedCertificate[], fileNames: string[]) => void;
}

export function XlsxImporter({ onLoad }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function processFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setParsing(true);
    setError(null);
    try {
      const allCerts: ScrapedCertificate[] = [];
      const names: string[] = [];
      for (const file of Array.from(files)) {
        names.push(file.name);
        const certs = await parseXlsxFile(file);
        allCerts.push(...certs);
      }
      if (allCerts.length === 0) {
        throw new Error(
          "Nenhum certificado encontrado. Confirma que o ficheiro foi exportado pelo scraper APJ (colunas: \"Nº Certificado\", \"Classe Energética\", etc.).",
        );
      }
      onLoad(allCerts, names);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setParsing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        className={`border-2 border-dashed rounded-lg p-7 text-center cursor-pointer transition-colors ${
          dragging
            ? "border-primary bg-primary/10"
            : "border-primary/40 hover:border-primary/70 hover:bg-primary/5"
        }`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
      >
        {parsing ? (
          <Loader2 className="h-8 w-8 text-primary/60 mx-auto mb-2 animate-spin" />
        ) : (
          <FileSpreadsheet className="h-8 w-8 text-primary/60 mx-auto mb-2" />
        )}
        <p className="text-sm font-medium">
          {parsing ? "A processar ficheiro(s)…" : "Arrastar XLSX aqui ou clicar para seleccionar"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Ficheiros <code>SCE_*.xlsx</code> exportados pelo scraper Python · múltiplos ficheiros aceites
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          multiple
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
