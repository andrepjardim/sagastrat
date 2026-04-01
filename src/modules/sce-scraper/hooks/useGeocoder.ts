// The geocoding loop now lives in GeocoderProvider (app-level context) so it
// persists across navigation. This re-export keeps existing consumers working.
export { useGeocoderContext as useGeocoder } from "@/providers/GeocoderProvider";
export type { GeocoderContextValue as UseGeocoder } from "@/providers/GeocoderProvider";
