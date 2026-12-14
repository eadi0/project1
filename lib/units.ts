/** Area unit conversion. Canonical unit: square metre. */
export const AREA_UNITS = {
  sqft: { label: "Sq. Ft.", sqm: 0.09290304 },
  sqm: { label: "Sq. M.", sqm: 1 },
  guntha: { label: "Guntha", sqm: 101.17141056 }, // 33 ft × 33 ft = 1,089 sq ft
  acre: { label: "Acres", sqm: 4046.8564224 }, // 40 guntha
  hectare: { label: "Hectares", sqm: 10000 },
  are: { label: "Are (R)", sqm: 100 },
  cent: { label: "Cents", sqm: 40.468564224 },
} as const;

export type AreaUnit = keyof typeof AREA_UNITS;

export function convertArea(value: number, from: AreaUnit, to: AreaUnit): number {
  return (value * AREA_UNITS[from].sqm) / AREA_UNITS[to].sqm;
}

/** Maharashtra 7/12 style "H.R.Sq.m" — e.g. 1.21.00 for 1 hectare 21 are. */
export function toHectareAre(sqm: number): string {
  const hectares = Math.floor(sqm / 10000);
  const rem = sqm - hectares * 10000;
  const ares = Math.floor(rem / 100);
  const m = Math.round(rem - ares * 100);
  return `${hectares}.${String(ares).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
}

/** Karnataka RTC style "A-G" — e.g. 2 acres 10 guntas. */
export function toAcreGuntha(sqm: number): string {
  const totalGuntha = sqm / AREA_UNITS.guntha.sqm;
  const acres = Math.floor(totalGuntha / 40);
  const guntha = totalGuntha - acres * 40;
  return `${acres} A ${guntha.toFixed(guntha % 1 === 0 ? 0 : 2)} G`;
}

/** Haversine distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** ULPIN (Bhu-Aadhaar) is a 14-character alphanumeric id. */
export function normaliseUlpin(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}
export function isValidUlpin(input: string): boolean {
  return /^[A-Z0-9]{14}$/.test(normaliseUlpin(input));
}
