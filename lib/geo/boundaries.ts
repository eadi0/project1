/**
 * State / District boundary layers for the Land Map (pan-India).
 *
 * Built by scripts/build-india-boundaries.mjs into public/data/boundaries:
 *   states.json              36 States/UTs (≈75 KB), loaded once
 *   districts/{lgdState}.json  one file per State/UT, loaded on demand
 *
 * Geometry is compact (flat [lng,lat,…] rings) and indicative only — it
 * orients the user and drives point-in-polygon jurisdiction lookup; it is
 * not a survey-grade or legal boundary.
 */
import { TILE_SIZE, type LngLat } from "./projection";

export type BBox = [number, number, number, number];

export interface BoundaryFeature {
  /** LGD code (state code for states; district code for districts; null if unmatched). */
  c: number | null;
  n: string;
  /** LGD state code. */
  s: number;
  ut?: boolean;
  /** [west, south, east, north] */
  b: BBox;
  /** Label point (inside the largest part). */
  l: LngLat;
  /** Polygons → rings → flat [lng, lat, …]; the first ring of each polygon is outer. */
  p: number[][][];
}

interface BoundaryFile {
  v: number;
  f: BoundaryFeature[];
}

export interface BoundarySource {
  states(): Promise<BoundaryFeature[]>;
  districts(stateCode: number): Promise<BoundaryFeature[]>;
}

export function httpBoundarySource(base = "/data/boundaries"): BoundarySource {
  const cache = new Map<string, Promise<BoundaryFeature[]>>();
  const get = (path: string) => {
    let p = cache.get(path);
    if (!p) {
      p = fetch(`${base}/${path}`).then(async (r) => {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error(`Could not load ${path} (HTTP ${r.status})`);
        return ((await r.json()) as BoundaryFile).f;
      });
      p.catch(() => cache.delete(path));
      cache.set(path, p);
    }
    return p;
  };
  return { states: () => get("states.json"), districts: (s) => get(`districts/${s}.json`) };
}

let current: BoundarySource = httpBoundarySource();
export const boundarySource = () => current;
/** Replace the data source (the single-file static build bundles the files). */
export function setBoundarySource(s: BoundarySource) {
  current = s;
}

/* ───────────────────────── geometry ───────────────────────── */

export function bboxContains(b: BBox, [x, y]: LngLat) {
  return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
}

export function bboxIntersects(a: BBox, b: BBox) {
  return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}

function inFlatRing(x: number, y: number, f: number[]) {
  let inside = false;
  for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
    const xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Even-odd point-in-polygon over every part (outer ring minus holes). */
export function featureContains(f: BoundaryFeature, ll: LngLat) {
  if (!bboxContains(f.b, ll)) return false;
  const [x, y] = ll;
  for (const poly of f.p) {
    if (!inFlatRing(x, y, poly[0])) continue;
    let hole = false;
    for (let i = 1; i < poly.length; i++) if (inFlatRing(x, y, poly[i])) hole = true;
    if (!hole) return true;
  }
  return false;
}

/** Squared distance (degrees², lat-scaled) from a point to a feature's edges. */
function edgeDistance(f: BoundaryFeature, [x, y]: LngLat) {
  const k = Math.cos((y * Math.PI) / 180);
  let best = Infinity;
  for (const poly of f.p) {
    for (const r of poly) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const ax = r[j] * k, ay = r[j + 1], bx = r[i] * k, by = r[i + 1];
        const px = x * k, py = y;
        const dx = bx - ax, dy = by - ay;
        const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
        const cx = ax + t * dx - px, cy = ay + t * dy - py;
        best = Math.min(best, cx * cx + cy * cy);
      }
    }
  }
  return best;
}

/**
 * The feature containing `ll`, or — because simplified coastlines and shared
 * edges can miss a point by a few hundred metres — the nearest one within
 * `toleranceDeg` (≈ 0.03° ≈ 3 km).
 */
export function locateIn(features: readonly BoundaryFeature[], ll: LngLat, toleranceDeg = 0.03): BoundaryFeature | null {
  for (const f of features) if (featureContains(f, ll)) return f;
  let best: BoundaryFeature | null = null, bd = toleranceDeg * toleranceDeg;
  const t = toleranceDeg;
  for (const f of features) {
    if (ll[0] < f.b[0] - t || ll[0] > f.b[2] + t || ll[1] < f.b[1] - t || ll[1] > f.b[3] + t) continue;
    const d = edgeDistance(f, ll);
    if (d < bd) (bd = d), (best = f);
  }
  return best;
}

export interface Jurisdiction {
  state: BoundaryFeature | null;
  district: BoundaryFeature | null;
}

/** Point-in-polygon: State, then that State's Districts (lazy-loaded). */
export async function identify(ll: LngLat, src: BoundarySource = boundarySource()): Promise<Jurisdiction> {
  const states = await src.states();
  const state = locateIn(states, ll);
  if (!state) return { state: null, district: null };
  const districts = await src.districts(state.s);
  return { state, district: locateIn(districts, ll) };
}

/* ───────────────────────── rendering ───────────────────────── */

/** World-pixel coordinate at zoom 0 (the map scales it by 2^zoom). */
function worldXY(lng: number, lat: number): [number, number] {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [((lng + 180) / 360) * TILE_SIZE, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE_SIZE];
}

const pathCache = new WeakMap<BoundaryFeature, string>();

/**
 * SVG path of a feature in zoom-0 world pixels — computed once, then placed
 * with a `translate scale(2^z)` transform so panning and zooming never
 * re-project the geometry.
 */
export function worldPath(f: BoundaryFeature): string {
  let d = pathCache.get(f);
  if (d != null) return d;
  const parts: string[] = [];
  for (const poly of f.p) {
    for (const r of poly) {
      let s = "";
      for (let i = 0; i < r.length; i += 2) {
        const [x, y] = worldXY(r[i], r[i + 1]);
        s += `${i ? "L" : "M"}${x.toFixed(4)} ${y.toFixed(4)}`;
      }
      parts.push(s + "Z");
    }
  }
  d = parts.join("");
  pathCache.set(f, d);
  return d;
}

export const bboxCenter = (b: BBox): LngLat => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

/** "Uttar Pradesh" → "UP"-style short tag for labels at the national view. */
export const STATE_ABBR: Record<number, string> = {
  35: "AN", 28: "AP", 12: "AR", 18: "AS", 10: "BR", 4: "CH", 22: "CG", 38: "DNHDD", 7: "DL", 30: "GA",
  24: "GJ", 6: "HR", 2: "HP", 1: "JK", 20: "JH", 29: "KA", 32: "KL", 37: "LA", 31: "LD", 23: "MP",
  27: "MH", 14: "MN", 17: "ML", 15: "MZ", 13: "NL", 21: "OD", 34: "PY", 3: "PB", 8: "RJ", 11: "SK",
  33: "TN", 36: "TS", 16: "TR", 9: "UP", 5: "UK", 19: "WB",
};
