/**
 * Web-Mercator (EPSG:3857) maths for the Land Map Explorer, plus small
 * geodesic helpers. Positions follow GeoJSON order: [lng, lat].
 */

export type LngLat = [number, number];

export const TILE_SIZE = 256;
export const MAX_LAT = 85.05112878;

/** World pixel coordinates of a position at a (fractional) zoom. */
export function project([lng, lat]: LngLat, zoom: number): { x: number; y: number } {
  const size = TILE_SIZE * 2 ** zoom;
  const la = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const s = Math.sin((la * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

export function unproject(x: number, y: number, zoom: number): LngLat {
  const size = TILE_SIZE * 2 ** zoom;
  const lng = (x / size) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / size;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return [lng, lat];
}

/** Ground resolution (metres per screen pixel) at a latitude and zoom. */
export function metresPerPixel(lat: number, zoom: number): number {
  return (156_543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

const R = 6_371_008.8;

/** Great-circle distance in metres. */
export function haversineM(a: LngLat, b: LngLat): number {
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing a → b, degrees clockwise from north. */
export function bearingDeg(a: LngLat, b: LngLat): number {
  const φ1 = (a[1] * Math.PI) / 180, φ2 = (b[1] * Math.PI) / 180, Δλ = ((b[0] - a[0]) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Local equirectangular frame (metres east / north) around an origin — cm-accurate for a few km. */
export function localFrame(origin: LngLat) {
  const ky = 111_320;
  const kx = 111_320 * Math.cos((origin[1] * Math.PI) / 180);
  return {
    toM: ([lng, lat]: LngLat) => ({ x: (lng - origin[0]) * kx, y: (lat - origin[1]) * ky }),
    toLL: (x: number, y: number): LngLat => [origin[0] + x / kx, origin[1] + y / ky],
  };
}

/** Geodesic polygon area (m²) of a ring, via a local frame around its first vertex. */
export function ringAreaSqm(ring: LngLat[]): number {
  if (ring.length < 3) return 0;
  const f = localFrame(ring[0]);
  const p = ring.map(f.toM);
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(a / 2);
}

/** Total length (m) of a path. */
export function pathLengthM(path: LngLat[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += haversineM(path[i - 1], path[i]);
  return d;
}

/** Ray-casting point-in-polygon on a single ring (planar in lng/lat — fine at parcel scale). */
export function pointInRing([x, y]: LngLat, ring: LngLat[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function ringCentroid(ring: LngLat[]): LngLat {
  const n = ring.length;
  return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
}

export function bboxOf(points: LngLat[]): [number, number, number, number] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of points) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return [w, s, e, n];
}

/** Zoom that fits a bbox into a viewport with padding. */
export function fitZoom(bbox: [number, number, number, number], width: number, height: number, pad = 48, maxZoom = 20): number {
  const [w, s, e, n] = bbox;
  for (let z = maxZoom; z > 2; z -= 0.25) {
    const a = project([w, n], z), b = project([e, s], z);
    if (b.x - a.x <= width - pad * 2 && b.y - a.y <= height - pad * 2) return z;
  }
  return 3;
}

/** Parse "18.5913, 73.7389" / "18.5913 73.7389" / "18.5913°N 73.7389°E" into [lng, lat]. */
export function parseLatLng(input: string): LngLat | null {
  const m = input.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i);
  if (!m) return null;
  let lat = parseFloat(m[1]);
  let lng = parseFloat(m[3]);
  if (m[2]?.toUpperCase() === "S") lat = -lat;
  if (m[4]?.toUpperCase() === "W") lng = -lng;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return [lng, lat];
}
