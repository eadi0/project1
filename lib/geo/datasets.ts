/**
 * GeoJSON datasets for the Land Map Explorer (Pune + Bengaluru sample zones).
 *
 * Everything is derived from the same sources as the Plot Intelligence
 * Workspace, so the map can never disagree with a report:
 *   - record parcels  ← LandRecord polygon, normalised to the 7/12 / RTC area
 *   - parcel status   ← rule-engine verdict + intel alerts (buildPlotCard)
 *   - hazard lines    ← PlotIntel hazards (distance + bearing from the boundary)
 *   - ground outline  ← boundaryTwin (encroachment-inset / map-scaled)
 * Context layers (cadastral grid, CDP zones, RERA layouts) are generated
 * deterministically around each record and are marked indicative.
 */
import type { LandClass, LandRecord, Localized, PlanningZone, Verdict } from "@/lib/types/domain";
import { LAND_RECORDS } from "@/lib/data/land-records";
import { boundaryTwin, getPlotIntel } from "@/lib/intel/plot-intel";
import { buildPlotCard, type RiskChip } from "@/lib/intel/plot-card";
import { ccw, edgeFacing, type Pt } from "@/lib/intel/geometry";
import { MAP_REGIONS } from "./context";
import { PAN_INDIA_CITIES, PAN_INDIA_SAMPLES } from "./pan-india-samples";
import { localFrame, ringAreaSqm, type LngLat } from "./projection";

/* ───────────────────────── GeoJSON types ───────────────────────── */

export interface Feature<G, P> {
  type: "Feature";
  id: string;
  geometry: G;
  properties: P;
}
export interface FeatureCollection<G, P> {
  type: "FeatureCollection";
  features: Feature<G, P>[];
}
export type Polygon = { type: "Polygon"; coordinates: LngLat[][] };
export type LineString = { type: "LineString"; coordinates: LngLat[] };
export type PointGeom = { type: "Point"; coordinates: LngLat };

export type ParcelStatus = Verdict | "UNVERIFIED";
export type Side = "north" | "east" | "south" | "west";

export interface RoadAccess {
  side: Side;
  widthM: number;
  name: Localized;
}

export interface ParcelProps {
  kind: "record" | "grid";
  recordId?: string;
  /** Display survey number, e.g. "Gat 245", "S. No. 1123/2", "Sy. No. 45/3". */
  survey: string;
  village: string;
  taluka: string;
  district: string;
  city: string;
  stateCode: string;
  /** Official LGD codes (pan-India sample parcels carry them for state-rules hand-off). */
  lgd?: { state: number; district: number };
  /** Pan-India sample: a short finding shown in place of the full record detail. */
  note?: Localized;
  landClass: LandClass;
  areaSqm: number;
  status: ParcelStatus;
  headline?: Localized;
  alerts?: RiskChip[];
}

export interface RecordDetail {
  recordId: string;
  ulpin: string;
  owners: { name: string; share: string }[];
  rorLabel: string;
  paperAreaSqm: number;
  groundAreaSqm: number;
  mapAreaSqm: number;
  matchPct: number;
  /** Ground (as-surveyed / map) outline. */
  ground: LngLat[];
  road: RoadAccess | null;
  encroachments: { side: Side; depthM: number; by: Localized }[];
  hazards: { name: Localized; distanceM: number; bufferM: number; status: "CLEAR" | "WATCH" | "AFFECTED" }[];
  source: string;
}

export type HazardKind = "RING_ROAD" | "FLOOD" | "LAKE";
export interface HazardProps {
  kind: HazardKind;
  name: Localized;
  bufferM: number;
  status?: "CLEAR" | "WATCH" | "AFFECTED";
  source: string;
}

export interface ZoneProps {
  zone: PlanningZone | "PUBLIC";
  code: string;
}

export interface LayoutProps {
  name: string;
  reraId: string;
  plots: number;
  approvedBy: string;
}

export interface RoadProps {
  recordId: string;
  widthM: number;
  name: Localized;
}

export interface GazetteerEntry {
  id: string;
  label: string;
  sub: string;
  kind: "city" | "village" | "taluka" | "parcel" | "place";
  center: LngLat;
  zoom: number;
  recordId?: string;
  /** Extra search tokens (survey numbers, ULPIN). */
  tokens: string[];
}

export interface LandMapData {
  parcels: FeatureCollection<Polygon, ParcelProps>;
  details: Record<string, RecordDetail>;
  roads: FeatureCollection<LineString, RoadProps>;
  hazardLines: FeatureCollection<LineString, HazardProps>;
  hazardBuffers: FeatureCollection<Polygon, HazardProps>;
  lakes: FeatureCollection<Polygon, HazardProps>;
  zones: FeatureCollection<Polygon, ZoneProps>;
  layouts: FeatureCollection<Polygon, LayoutProps>;
  context: {
    roads: { name: string; coordinates: LngLat[] }[];
    rivers: { name: string; coordinates: LngLat[] }[];
    places: { name: string; center: LngLat }[];
  };
  regions: { id: "PUNE" | "BLR"; label: string; bbox: [number, number, number, number]; center: LngLat }[];
  gazetteer: GazetteerEntry[];
}

/* ───────────────────────── helpers ───────────────────────── */

const L = (en: string, mr: string, hi: string): Localized => ({ en, mr, hi });

/** Deterministic PRNG (mulberry32) seeded from a string. */
function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const close = (ring: LngLat[]): LngLat[] => [...ring, ring[0]];
/** 7 decimals ≈ 1 cm — keeps the payload small without visible loss. */
const r7 = (v: number) => Math.round(v * 1e7) / 1e7;
const llr = (ll: LngLat): LngLat => [r7(ll[0]), r7(ll[1])];
const surveyText = (r: LandRecord) => (r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo);
function surveyLabel(stateCode: string, survey: string, hasHissa: boolean): string {
  if (stateCode === "KA") return `Sy. No. ${survey}`;
  return hasHissa ? `S. No. ${survey}` : `Gat ${survey}`;
}

/** Distance from the origin to a polygon's boundary along a unit direction (ray cast). */
function rayToBoundary(poly: Pt[], dx: number, dy: number): number {
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (a.x * ey - a.y * ex) / den;
    const u = (a.x * dy - a.y * dx) / den;
    if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
  }
  return best;
}

/** Offset a polyline by ±half width to build a buffer polygon. */
function bufferLine(line: Pt[], half: number): Pt[] {
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < line.length; i++) {
    const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const nx = -(q.y - p.y) / len, ny = (q.x - p.x) / len;
    left.push({ x: line[i].x + nx * half, y: line[i].y + ny * half });
    right.push({ x: line[i].x - nx * half, y: line[i].y - ny * half });
  }
  return [...left, ...right.reverse()];
}

/** Irregular blob ring (lakes) around a centre, radius in metres. */
function blob(seed: string, rx: number, ry: number, n = 28): Pt[] {
  const r = rng(seed);
  const k1 = r() * 6.28, k2 = r() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const w = 1 + 0.16 * Math.sin(3 * t + k1) + 0.09 * Math.sin(5 * t + k2);
    return { x: Math.cos(t) * rx * w, y: Math.sin(t) * ry * w };
  });
}

/* ───────────────────────── per-record config ───────────────────────── */

/** Road access recorded on the village map (Tippan / FMB) — null = landlocked. */
const ROAD_ACCESS: Record<string, RoadAccess | null> = {
  "MH-PUN-HAV-WAGHOLI-1123-2": { side: "south", widthM: 9, name: L("9 m colony road", "९ मी कॉलनी रस्ता", "9 मी कॉलोनी सड़क") },
  "MH-PUN-MUL-HINJEWADI-245": { side: "west", widthM: 6, name: L("6 m Shiv-rasta (village road)", "६ मी शिव-रस्ता", "6 मी शिव-रास्ता (गाँव सड़क)") },
  "MH-PUN-HAV-KADAMWAKVASTI-88-1A": { side: "north", widthM: 12, name: L("12 m DP road (widening to 18 m)", "१२ मी DP रस्ता (१८ मी रुंदीकरण)", "12 मी DP सड़क (18 मी चौड़ीकरण)") },
  "MH-PUN-MAV-KAMSHET-17": null,
  "MH-PUN-MAV-TALEGAON-302-4": { side: "east", widthM: 9, name: L("9 m internal layout road", "९ मी अंतर्गत लेआउट रस्ता", "9 मी आंतरिक लेआउट सड़क") },
  "KA-BLR-ANE-CHANDAPURA-45-3": { side: "north", widthM: 9, name: L("30 ft layout road", "३० फूट लेआउट रस्ता", "30 फ़ुट लेआउट सड़क") },
  "KA-BLR-BEE-VARTHUR-112-2": { side: "south", widthM: 6, name: L("20 ft private road (not handed over)", "२० फूट खासगी रस्ता (हस्तांतरित नाही)", "20 फ़ुट निजी सड़क (हस्तांतरित नहीं)") },
  "KA-BLR-DEV-KUNDANA-78": { side: "east", widthM: 4, name: L("Cart track (bandi daari)", "गाडी रस्ता (बंडी दारी)", "बैलगाड़ी रास्ता (बंडी दारी)") },
  "KA-BLR-YEL-JAKKUR-21-4": { side: "west", widthM: 12, name: L("12 m BDA road", "१२ मी BDA रस्ता", "12 मी BDA सड़क") },
};

const RERA: Record<string, { name: string; reraId: string; approvedBy: string }> = {
  "MH-PUN-MAV-TALEGAON-302-4": { name: "Shree Ganesh Greens — Phase 1", reraId: "MahaRERA P52100049876 (sample)", approvedBy: "PMRDA layout sanction (sample)" },
  "KA-BLR-ANE-CHANDAPURA-45-3": { name: "Chandapura Sunrise Layout", reraId: "PRM/KA/RERA/1251/308/PR/(sample)", approvedBy: "Anekal Planning Authority (sample)" },
  "MH-PUN-HAV-WAGHOLI-1123-2": { name: "Wagholi Lakeview Plots", reraId: "MahaRERA P52100031204 (sample)", approvedBy: "PMC layout sanction (sample)" },
};

const ZONE_RING: Record<string, Array<PlanningZone | "PUBLIC">> = {
  MH: ["RESIDENTIAL", "AGRICULTURAL", "GREEN_BELT", "RESIDENTIAL", "COMMERCIAL", "AGRICULTURAL", "PUBLIC", "INDUSTRIAL"],
  KA: ["RESIDENTIAL", "AGRICULTURAL", "COMMERCIAL", "RESIDENTIAL", "PUBLIC", "INDUSTRIAL", "AGRICULTURAL", "RESIDENTIAL"],
};
const ZONE_CODE: Record<PlanningZone | "PUBLIC", string> = {
  RESIDENTIAL: "R",
  COMMERCIAL: "C",
  INDUSTRIAL: "I",
  AGRICULTURAL: "A",
  GREEN_BELT: "G",
  PUBLIC: "PS",
  NONE: "—",
};

const SIDE_VEC: Record<Side, [number, number]> = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };

/* ───────────────────────── builder ───────────────────────── */

function build(): LandMapData {
  const parcels: Feature<Polygon, ParcelProps>[] = [];
  const details: Record<string, RecordDetail> = {};
  const roads: Feature<LineString, RoadProps>[] = [];
  const hazardLines: Feature<LineString, HazardProps>[] = [];
  const hazardBuffers: Feature<Polygon, HazardProps>[] = [];
  const zones: Feature<Polygon, ZoneProps>[] = [];
  const layouts: Feature<Polygon, LayoutProps>[] = [];
  const gazetteer: GazetteerEntry[] = [];

  for (const r of LAND_RECORDS) {
    const card = buildPlotCard(r);
    const intel = getPlotIntel(r);
    const twin = boundaryTwin(r, intel);
    const city = card.city as "Pune" | "Bengaluru";
    // toLocalMetres() uses the vertex mean as origin; mirror it exactly.
    const origin: LngLat = [r.polygon.reduce((s, p) => s + p[1], 0) / r.polygon.length, r.polygon.reduce((s, p) => s + p[0], 0) / r.polygon.length];
    const f = localFrame(origin);
    const toLL = (p: Pt) => llr(f.toLL(p.x, p.y));
    const paper = ccw(twin.paper);
    const survey = surveyText(r);
    const label = surveyLabel(r.stateCode, survey, !!r.hissa);

    parcels.push({
      type: "Feature",
      id: r.id,
      geometry: { type: "Polygon", coordinates: [close(paper.map(toLL))] },
      properties: {
        kind: "record",
        recordId: r.id,
        survey: label,
        village: r.village,
        taluka: r.taluka,
        district: r.district,
        city,
        stateCode: r.stateCode,
        landClass: r.landClass,
        areaSqm: r.areaSqm,
        status: card.verdict,
        headline: card.risk.label,
        alerts: card.alerts,
      },
    });

    const road = ROAD_ACCESS[r.id] ?? null;
    details[r.id] = {
      recordId: r.id,
      ulpin: r.ulpin,
      owners: r.owners.map((o) => ({ name: o.name, share: o.share })),
      rorLabel: r.stateCode === "MH" ? "7/12 Satbara" : "RTC (Pahani)",
      paperAreaSqm: twin.paperAreaSqm,
      groundAreaSqm: twin.groundAreaSqm,
      mapAreaSqm: r.mapMatch.mapAreaSqm,
      matchPct: twin.matchPct,
      ground: ccw(twin.ground).map(toLL),
      road,
      encroachments: intel.boundary.encroachments.map((e) => ({ side: edgeFacing(paper, e.edge), depthM: e.depthM, by: e.by })),
      hazards: intel.hazards.map((h) => ({ name: h.name, distanceM: h.distanceM, bufferM: h.bufferM, status: h.status })),
      source: `${r.lastFetchedFrom} · ${r.lastUpdated}`,
    };

    /* ── cadastral lattice (Tippan / FMB) around the record ── */
    const rand = rng(r.id);
    const side = Math.max(12, Math.sqrt(r.areaSqm));
    const pick = (fn: (p: Pt) => number, max: boolean) => paper.reduce((a, b) => ((max ? fn(b) > fn(a) : fn(b) < fn(a)) ? b : a));
    const corners = {
      sw: pick((p) => p.x + p.y, false),
      ne: pick((p) => p.x + p.y, true),
      se: pick((p) => p.x - p.y, true),
      nw: pick((p) => p.x - p.y, false),
    };
    const N = 6; // vertices per axis → 5 × 5 cells, record in the centre cell (2,2)
    const V: Pt[][] = [];
    for (let i = 0; i < N; i++) {
      V[i] = [];
      for (let j = 0; j < N; j++) {
        const jitter = side * 0.17;
        V[i][j] = { x: (i - 2.5) * side + (rand() - 0.5) * 2 * jitter, y: (j - 2.5) * side + (rand() - 0.5) * 2 * jitter };
      }
    }
    V[2][2] = corners.sw;
    V[3][2] = corners.se;
    V[3][3] = corners.ne;
    V[2][3] = corners.nw;

    const baseNo = parseInt(r.surveyNo, 10) || 1;
    const hissaNo = r.hissa ? parseInt(r.hissa, 10) || 1 : 0;
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < N - 1; j++) {
        if (i === 2 && j === 2) continue;
        const dx = i - 2, dy = j - 2;
        const ring = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]].map(toLL);
        let no: string;
        if (r.hissa) {
          const h = hissaNo + dx;
          no = `${baseNo + dy}/${h > 0 ? h : h + 7}`;
        } else no = String(Math.max(1, baseNo + dy * 7 + dx));
        const urban = r.landClass !== "AGRICULTURAL";
        const roll = rand();
        const landClass: LandClass = urban ? (roll < 0.82 ? "NA_RESIDENTIAL" : "NA_COMMERCIAL") : roll < 0.78 ? "AGRICULTURAL" : "NA_RESIDENTIAL";
        parcels.push({
          type: "Feature",
          id: `${r.id}~${i}${j}`,
          geometry: { type: "Polygon", coordinates: [close(ring)] },
          properties: {
            kind: "grid",
            survey: surveyLabel(r.stateCode, no, !!r.hissa),
            village: r.village,
            taluka: r.taluka,
            district: r.district,
            city,
            stateCode: r.stateCode,
            landClass,
            areaSqm: Math.round(ringAreaSqm(ring) * 100) / 100,
            status: "UNVERIFIED",
          },
        });
      }
    }

    /* ── access road along the lattice line on the access side ── */
    if (road) {
      const line: Pt[] =
        road.side === "south" ? V.map((col) => col[2]) : road.side === "north" ? V.map((col) => col[3]) : road.side === "west" ? V[2] : V[3];
      roads.push({ type: "Feature", id: `road~${r.id}`, geometry: { type: "LineString", coordinates: line.map(toLL) }, properties: { recordId: r.id, widthM: road.widthM, name: road.name } });
    }

    /* ── RERA plotted layout: outer ring of cells 1..4 ── */
    const rera = RERA[r.id];
    if (rera) {
      const ringPts: Pt[] = [];
      for (let i = 1; i <= 4; i++) ringPts.push(V[i][1]);
      for (let j = 2; j <= 4; j++) ringPts.push(V[4][j]);
      for (let i = 3; i >= 1; i--) ringPts.push(V[i][4]);
      for (let j = 3; j >= 2; j--) ringPts.push(V[1][j]);
      layouts.push({ type: "Feature", id: `rera~${r.id}`, geometry: { type: "Polygon", coordinates: [close(ringPts.map(toLL))] }, properties: { name: rera.name, reraId: rera.reraId, plots: 9, approvedBy: rera.approvedBy } });
    }

    /* ── CDP / RMP land-use zones: 3 × 3 blocks, record zone in the centre ── */
    const Z = Math.max(260, side * 6);
    const ringZones = ZONE_RING[r.stateCode] ?? ZONE_RING.MH;
    const shift = Math.floor(rand() * ringZones.length);
    let k = 0;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const zone = a === 0 && b === 0 ? r.planningZone : ringZones[(k++ + shift) % ringZones.length];
        const x0 = a * Z - Z / 2, y0 = b * Z - Z / 2;
        const box: Pt[] = [{ x: x0, y: y0 }, { x: x0 + Z, y: y0 }, { x: x0 + Z, y: y0 + Z }, { x: x0, y: y0 + Z }];
        zones.push({ type: "Feature", id: `zone~${r.id}~${a}${b}`, geometry: { type: "Polygon", coordinates: [close(box.map(toLL))] }, properties: { zone, code: ZONE_CODE[zone] } });
      }
    }

    /* ── hazard alignments, placed from the intel's distance + bearing ── */
    for (const h of intel.hazards) {
      const rad = (h.bearingDeg * Math.PI) / 180;
      const dx = Math.sin(rad), dy = Math.cos(rad);
      const px = -dy, py = dx; // perpendicular
      const r0 = rayToBoundary(paper, dx, dy) + h.distanceM;
      const isRoad = h.id === "RING_ROAD";
      const len = isRoad ? 5200 : 2600;
      const hr = rng(`${r.id}:${h.id}`);
      const phase = hr() * 6.28;
      const pts: Pt[] = [];
      for (let s = -len / 2; s <= len / 2 + 1e-6; s += len / 48) {
        // Bend away from the parcel so the closest point stays at the stated distance.
        const away = isRoad ? (s * s) / 24000 : (90 * (1 - Math.cos((2 * Math.PI * s) / 700 + phase))) / 2 * Math.min(1, Math.abs(s) / 220) + (s * s) / 30000;
        pts.push({ x: dx * (r0 + away) + px * s, y: dy * (r0 + away) + py * s });
      }
      const props: HazardProps = { kind: isRoad ? "RING_ROAD" : "FLOOD", name: h.name, bufferM: h.bufferM, status: h.status, source: h.source };
      hazardLines.push({ type: "Feature", id: `hz~${r.id}~${h.id}`, geometry: { type: "LineString", coordinates: pts.map(toLL) }, properties: props });
      hazardBuffers.push({ type: "Feature", id: `hzb~${r.id}~${h.id}`, geometry: { type: "Polygon", coordinates: [close(bufferLine(pts, h.bufferM).map(toLL))] }, properties: props });
    }

    /* ── search index ── */
    const centre = origin;
    gazetteer.push({
      id: `parcel:${r.id}`,
      label: `${label}, ${r.village}`,
      sub: `${r.taluka}, ${city} · ULPIN ${r.ulpin}`,
      kind: "parcel",
      center: centre,
      zoom: 18,
      recordId: r.id,
      tokens: [survey, r.surveyNo, r.ulpin, r.village, r.taluka, label],
    });
    if (!gazetteer.some((g) => g.id === `village:${r.village}`))
      gazetteer.push({ id: `village:${r.village}`, label: r.village, sub: `${r.taluka}, ${r.district}`, kind: "village", center: centre, zoom: 16, recordId: r.id, tokens: [r.village] });
    if (!gazetteer.some((g) => g.id === `taluka:${r.taluka}`))
      gazetteer.push({ id: `taluka:${r.taluka}`, label: `${r.taluka} taluka`, sub: r.district, kind: "taluka", center: centre, zoom: 13, tokens: [r.taluka] });
  }

  /* ── pan-India sample parcels (HR, UP, TS, TN, GJ, RJ) + a cadastral lattice each ── */
  for (const sp of PAN_INDIA_SAMPLES) {
    const f = localFrame(sp.center);
    const rand = rng(sp.id);
    const side = Math.sqrt(sp.areaSqm);
    const rot = (sp.rot * Math.PI) / 180;
    const R = (x: number, y: number): Pt => ({ x: x * Math.cos(rot) - y * Math.sin(rot), y: x * Math.sin(rot) + y * Math.cos(rot) });
    const N = 6;
    const V: Pt[][] = [];
    for (let i = 0; i < N; i++) {
      V[i] = [];
      for (let j = 0; j < N; j++) {
        const jitter = (i === 2 || i === 3) && (j === 2 || j === 3) ? side * 0.06 : side * 0.16;
        V[i][j] = R((i - 2.5) * side + (rand() - 0.5) * 2 * jitter, (j - 2.5) * side + (rand() - 0.5) * 2 * jitter);
      }
    }
    const toLL = (p: Pt) => llr(f.toLL(p.x, p.y));
    const ring = [V[2][2], V[3][2], V[3][3], V[2][3]].map(toLL);
    const props = { village: sp.village, taluka: sp.taluka, district: sp.district, city: sp.city, stateCode: sp.stateCode, lgd: { state: sp.lgdState, district: sp.lgdDistrict } };
    parcels.push({
      type: "Feature",
      id: sp.id,
      geometry: { type: "Polygon", coordinates: [close(ring)] },
      properties: {
        kind: "record",
        survey: sp.survey,
        ...props,
        landClass: sp.landClass,
        areaSqm: Math.round(ringAreaSqm(ring) * 100) / 100,
        status: sp.status,
        headline: sp.headline,
        alerts: sp.alerts,
        note: sp.note,
      },
    });
    const m = sp.survey.match(/(\d+)(?!.*\d)/);
    const base = m ? parseInt(m[1], 10) : 1;
    const prefix = m ? sp.survey.slice(0, m.index) : `${sp.survey} `;
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < N - 1; j++) {
        if (i === 2 && j === 2) continue;
        const cell = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]].map(toLL);
        const roll = rand();
        parcels.push({
          type: "Feature",
          id: `${sp.id}~${i}${j}`,
          geometry: { type: "Polygon", coordinates: [close(cell)] },
          properties: {
            kind: "grid",
            survey: `${prefix}${Math.max(1, base + (j - 2) * 7 + (i - 2))}`,
            ...props,
            landClass: sp.landClass === "AGRICULTURAL" ? (roll < 0.8 ? "AGRICULTURAL" : "NA_RESIDENTIAL") : roll < 0.85 ? "NA_RESIDENTIAL" : "NA_COMMERCIAL",
            areaSqm: Math.round(ringAreaSqm(cell) * 100) / 100,
            status: "UNVERIFIED",
          },
        });
      }
    }
    gazetteer.push({
      id: `parcel:${sp.id}`,
      label: `${sp.survey}, ${sp.village}`,
      sub: `${sp.taluka}, ${sp.district} · ${sp.city}`,
      kind: "parcel",
      center: sp.center,
      zoom: 18,
      recordId: sp.id,
      tokens: [sp.survey, String(base), sp.village, sp.taluka, sp.city, sp.district],
    });
    if (!gazetteer.some((g) => g.id === `village:${sp.village}`))
      gazetteer.push({ id: `village:${sp.village}`, label: sp.village, sub: `${sp.taluka}, ${sp.district}`, kind: "village", center: sp.center, zoom: 16, recordId: sp.id, tokens: [sp.village] });
  }
  for (const c of PAN_INDIA_CITIES)
    gazetteer.push({ id: `city:${c.name}`, label: c.name, sub: c.state, kind: "city", center: c.center, zoom: c.zoom, tokens: c.tokens });

  /* ── lakes with statutory buffers (eco-sensitive) ── */
  const lakes: Feature<Polygon, HazardProps>[] = [];
  for (const region of MAP_REGIONS) {
    for (const lake of region.lakes) {
      const f = localFrame([lake.lng, lake.lat]);
      const rx = lake.r * 111_320 * Math.cos((lake.lat * Math.PI) / 180);
      const ry = lake.r * 111_320 * 0.72;
      const ring = blob(lake.name, rx, ry);
      const buffer = region.stateCode === "KA" ? 30 : 100;
      const name = region.stateCode === "KA" ? L(`${lake.name} lake (30 m buffer)`, `${lake.name} तलाव (३० मी बफर)`, `${lake.name} झील (30 मी बफ़र)`) : L(`${lake.name} reservoir (flood line)`, `${lake.name} जलाशय (पूररेषा)`, `${lake.name} जलाशय (बाढ़ रेखा)`);
      const props: HazardProps = { kind: "LAKE", name, bufferM: buffer, source: region.stateCode === "KA" ? "BDA RMP 2015 lake buffer (indicative outline)" : "WRD flood line (indicative outline)" };
      lakes.push({ type: "Feature", id: `lake~${lake.name}`, geometry: { type: "Polygon", coordinates: [close(ring.map((p) => llr(f.toLL(p.x, p.y))))] }, properties: props });
      const grow = ring.map((p) => {
        const d = Math.hypot(p.x, p.y) || 1;
        return llr(f.toLL(p.x + (p.x / d) * buffer, p.y + (p.y / d) * buffer));
      });
      hazardBuffers.push({ type: "Feature", id: `lakeb~${lake.name}`, geometry: { type: "Polygon", coordinates: [close(grow)] }, properties: props });
    }
  }

  /* ── context + regions + city/place search ── */
  const context: LandMapData["context"] = { roads: [], rivers: [], places: [] };
  const regions: LandMapData["regions"] = [];
  for (const region of MAP_REGIONS) {
    const { minLat, maxLat, minLng, maxLng } = region.bounds;
    regions.push({ id: region.id, label: region.label, bbox: [minLng, minLat, maxLng, maxLat], center: [region.center.lng, region.center.lat] });
    for (const rd of region.roads) context.roads.push({ name: rd.name, coordinates: rd.points.map(([la, ln]) => [ln, la]) });
    for (const rv of region.rivers) context.rivers.push({ name: rv.name, coordinates: rv.points.map(([la, ln]) => [ln, la]) });
    for (const p of region.places) {
      context.places.push({ name: p.name, center: [p.lng, p.lat] });
      const isCity = /City$/.test(p.name);
      if (!gazetteer.some((g) => g.label === p.name))
        gazetteer.push({ id: `place:${p.name}`, label: p.name, sub: region.label, kind: isCity ? "city" : "place", center: [p.lng, p.lat], zoom: isCity ? 11 : 14, tokens: [p.name, isCity ? (region.id === "PUNE" ? "Pune" : "Bengaluru Bangalore") : ""] });
    }
  }

  return {
    parcels: { type: "FeatureCollection", features: parcels },
    details,
    roads: { type: "FeatureCollection", features: roads },
    hazardLines: { type: "FeatureCollection", features: hazardLines },
    hazardBuffers: { type: "FeatureCollection", features: hazardBuffers },
    lakes: { type: "FeatureCollection", features: lakes },
    zones: { type: "FeatureCollection", features: zones },
    layouts: { type: "FeatureCollection", features: layouts },
    context,
    regions,
    gazetteer,
  };
}

let cache: LandMapData | null = null;
/** Build (once) the full map dataset. Pure and serialisable — safe to pass to client components. */
export function getLandMapData(): LandMapData {
  return (cache ??= build());
}

/** Edge side vector, exported for label placement. */
export { SIDE_VEC };
