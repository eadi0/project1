import { AREA_UNITS } from "@/lib/units";
import { M_TO_FT } from "@/lib/intel/geometry";

const nf = (d: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });

export const fmtInt = (v: number) => nf(0).format(Math.round(v));
export const fmt = (v: number, d = 1) => nf(d).format(v);

export function sqftOf(sqm: number) {
  return sqm / AREA_UNITS.sqft.sqm;
}

/** "12,950 sq ft · 2.99 Guntha" for small plots; "2 A 39.6 G" style acres + guntha for farmland. */
export function areaParts(sqm: number) {
  const guntha = sqm / AREA_UNITS.guntha.sqm;
  const acres = sqm / AREA_UNITS.acre.sqm;
  return {
    sqft: fmtInt(sqftOf(sqm)),
    sqm: fmtInt(sqm),
    guntha: fmt(guntha, guntha < 10 ? 2 : 1),
    acres: fmt(acres, 3),
    /** Compact secondary unit: Guntha below 1 acre, Acres above. */
    local: acres >= 1 ? `${fmt(acres, 2)} Acres` : `${fmt(guntha, 2)} Guntha`,
  };
}

/** Edge / distance label: feet primary, metres secondary; km above 1 km. */
export function lengthParts(m: number) {
  if (m >= 1000) return { primary: `${fmt(m / 1000, 2)} km`, secondary: `${fmt((m * M_TO_FT) / 5280, 2)} mi` };
  return { primary: `${fmt(m * M_TO_FT, 1)} ft`, secondary: `${fmt(m, 1)} m` };
}

/** Scale-bar length (metres) and its width in px, for a target width. */
export function niceScale(metresPerPixel: number, targetPx = 96) {
  const raw = metresPerPixel * targetPx;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const step = n >= 5 ? 5 : n >= 2 ? 2 : 1;
  const metres = step * pow;
  return { metres, px: metres / metresPerPixel, label: metres >= 1000 ? `${metres / 1000} km` : `${metres} m` };
}
