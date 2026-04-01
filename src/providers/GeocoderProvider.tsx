import { createContext, useCallback, useContext, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  updateGeocode,
  markGeocodeFailed,
  type SceCertificate,
} from "@/core/services/sceService";

interface GeocodeResult {
  lat: number;
  lng: number;
  display_name: string;
}

/** 1 request/second — Nominatim ToS requirement */
const GEOCODE_DELAY_MS = 1100;

function buildQuery(cert: SceCertificate): string | null {
  const parts: string[] = [];
  if (cert.address && cert.address !== "N/D") parts.push(cert.address);
  if (cert.locality && cert.locality !== "N/D") parts.push(cert.locality);
  if (cert.parish_name && cert.parish_name !== "N/D") parts.push(cert.parish_name);
  if (cert.municipality && cert.municipality !== "N/D") parts.push(cert.municipality);
  if (parts.length === 0) return null; // nothing useful — skip
  parts.push("Madeira", "Portugal");
  return parts.join(", ");
}

export interface GeocoderContextValue {
  geocoding: boolean;
  geocodedCount: number;
  failedCount: number;
  failedCerts: SceCertificate[];
  total: number;
  startGeocoding: (certs: SceCertificate[]) => Promise<void>;
  cancelGeocoding: () => void;
  removeFailedCert: (id: string) => void;
}

const GeocoderContext = createContext<GeocoderContextValue | null>(null);

export function GeocoderProvider({ children }: { children: React.ReactNode }) {
  const [geocoding, setGeocoding] = useState(false);
  const [geocodedCount, setGeocodedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [failedCerts, setFailedCerts] = useState<SceCertificate[]>([]);
  const [total, setTotal] = useState(0);
  const cancelRef = useRef(false);

  const startGeocoding = useCallback(async (certs: SceCertificate[]) => {
    // Don't allow concurrent runs
    if (geocoding) return;

    const pending = certs.filter((c) => !c.lat && !c.geocode_failed);
    if (pending.length === 0) return;

    cancelRef.current = false;
    setGeocoding(true);
    setTotal(pending.length);
    setGeocodedCount(0);
    setFailedCount(0);
    setFailedCerts([]);

    for (const cert of pending) {
      if (cancelRef.current) break;

      const query = buildQuery(cert);
      if (!query) {
        // No useful address data — skip; cert stays pending for manual geocoding
        continue;
      }

      try {
        const result = await invoke<GeocodeResult | null>("nominatim_geocode", { query });

        if (result) {
          await updateGeocode(cert.id, result.lat, result.lng);
          setGeocodedCount((n) => n + 1);
        } else {
          // Nominatim returned no match — mark as permanently failed
          await markGeocodeFailed(cert.id);
          setFailedCount((n) => n + 1);
          setFailedCerts((prev) => [...prev, cert]);
        }
      } catch {
        // Tauri/network error — leave cert as pending so it can be retried next run
      }

      await new Promise((r) => setTimeout(r, GEOCODE_DELAY_MS));
    }

    setGeocoding(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancelGeocoding = useCallback(() => {
    cancelRef.current = true;
    setGeocoding(false);
  }, []);

  const removeFailedCert = useCallback((id: string) => {
    setFailedCerts((prev) => prev.filter((c) => c.id !== id));
    setFailedCount((n) => Math.max(0, n - 1));
  }, []);

  return (
    <GeocoderContext.Provider
      value={{ geocoding, geocodedCount, failedCount, failedCerts, total, startGeocoding, cancelGeocoding, removeFailedCert }}
    >
      {children}
    </GeocoderContext.Provider>
  );
}

export function useGeocoderContext(): GeocoderContextValue {
  const ctx = useContext(GeocoderContext);
  if (!ctx) throw new Error("useGeocoderContext must be used within GeocoderProvider");
  return ctx;
}
