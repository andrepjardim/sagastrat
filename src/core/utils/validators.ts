// Madeira bounding box
const MADEIRA_BOUNDS = {
  latMin: 32.3,
  latMax: 33.1,
  lngMin: -17.3,
  lngMax: -16.4,
};

export function isValidMadeiraCoords(lat: number, lng: number): boolean {
  return (
    lat >= MADEIRA_BOUNDS.latMin &&
    lat <= MADEIRA_BOUNDS.latMax &&
    lng >= MADEIRA_BOUNDS.lngMin &&
    lng <= MADEIRA_BOUNDS.lngMax
  );
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPrice(value: number): boolean {
  return value >= 0 && value <= 100_000_000;
}

export function isValidArea(value: number): boolean {
  return value >= 0 && value <= 100_000;
}
