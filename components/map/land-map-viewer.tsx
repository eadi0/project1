"use client";

import * as React from "react";
import { getRecordById } from "@/lib/data/land-records";
import { parcelFromRecord, useSelectedParcel } from "@/lib/parcel/context";
import { useStateRulesFile } from "@/lib/state-rules/client";
import { AnimatePresence, motion } from "framer-motion";
import { Crosshair, MapPin, Navigation, X } from "lucide-react";
import type { Feature, LandMapData, ParcelProps, Polygon } from "@/lib/geo/datasets";
import { bboxOf, haversineM, metresPerPixel, pathLengthM, pointInRing, project, ringAreaSqm, ringCentroid, type LngLat } from "@/lib/geo/projection";
import { bboxIntersects, boundarySource, identify, locateIn, STATE_ABBR, worldPath, type BBox as GeoBBox, type BoundaryFeature } from "@/lib/geo/boundaries";
import { useStateRules, terminologyFor } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { useMapView, type MapView } from "./use-map-view";
import { BASEMAPS, TileLayer, type BaseMap, type TileHealth } from "./tile-layer";
import { BaseSwitcher, MapToolbar, MeasurePanel, OverlayPanel, ScaleBar, STATUS_COLOR, type Layers, type MapMode } from "./map-panels";
import { ParcelDrawer, ringEdges } from "./parcel-drawer";
import { MapSearch, type AreaPick, type SearchContext } from "./map-search";
import { JurisdictionCard, type JurisdictionState } from "./jurisdiction-card";
import { areaParts, lengthParts } from "./format";

type PFeature = Feature<Polygon, ParcelProps>;
type BBox = [number, number, number, number];

const DRAWER_W = 416 + 12;
/** All-India extent (incl. A&N and Lakshadweep). */
const INDIA_BBOX: GeoBBox = [68.1, 6.7, 97.4, 37.1];
/** Zoom bands: State outlines → District outlines → village cadastre + parcels. */
const DISTRICT_ZOOM = 6.4;
const BOUNDARY_MAX_ZOOM = 13.5;
const CLUSTER_ZOOM = 8.5;
const BOUNDARY_ATTRIBUTION = "Boundaries: DataMeet (indicative, SOI outline)";
const ZONE_FILL: Record<string, string> = {
  RESIDENTIAL: "#F59E0B",
  COMMERCIAL: "#3B82F6",
  INDUSTRIAL: "#8B5CF6",
  AGRICULTURAL: "#84CC16",
  GREEN_BELT: "#16A34A",
  PUBLIC: "#06B6D4",
  NONE: "#94A3B8",
};

function useIsMobile() {
  const [m, setM] = React.useState(false);
  React.useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}

export interface LandMapViewerProps {
  data: LandMapData;
  /** A record id to open, "pin" to start in pin-drop mode, or a region id. */
  focus?: string;
  className?: string;
}

/**
 * Dependency-free slippy map for cadastral due diligence. Raster tiles come
 * from key-free public sources; when they cannot load (offline, CSP) the map
 * keeps working on its built-in vector base.
 */
export function LandMapViewer({ data, focus, className }: LandMapViewerProps) {
  const { t, L } = useI18n();
  const mobile = useIsMobile();
  const startRegion: "PUNE" | "BLR" | null = focus === "BLR" || focus?.startsWith("KA-") ? "BLR" : focus === "PUNE" || focus?.startsWith("MH-") ? "PUNE" : null;
  const { view, size, setSize, toScreen, toLngLat, panBy, zoomAround, flyTo, fitBounds, setView } = useMapView({ center: [80, 22], zoom: 4.5 });

  const [base, setBase] = React.useState<BaseMap>("satellite");
  const [health, setHealth] = React.useState<Record<BaseMap, TileHealth>>({ satellite: "loading", terrain: "loading", street: "loading" });
  const [layers, setLayers] = React.useState<Layers>({ states: true, districts: true, cadastral: true, cdp: false, flood: true, rera: false });
  const [mode, setMode] = React.useState<MapMode>(focus === "pin" ? "pin" : "inspect");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const [cursor, setCursor] = React.useState<LngLat | null>(null);
  const [pin, setPin] = React.useState<{ ll: LngLat; hit: string | null; nearest: { id: string; m: number } | null } | null>(null);
  const [measure, setMeasure] = React.useState<{ pts: LngLat[]; done: boolean }>({ pts: [], done: false });
  const [showEdges, setShowEdges] = React.useState(true);

  /* ───── State / District boundary layers (lazy) ───── */
  const [states, setStates] = React.useState<BoundaryFeature[]>([]);
  const [districtsBy, setDistrictsBy] = React.useState<Map<number, BoundaryFeature[]>>(() => new Map());
  const [focusState, setFocusState] = React.useState<number | null>(null);
  const [bHover, setBHover] = React.useState<{ f: BoundaryFeature; state: BoundaryFeature; level: "state" | "district"; x: number; y: number } | null>(null);
  const [jur, setJur] = React.useState<JurisdictionState | null>(null);
  const requested = React.useRef(new Set<number>());
  const idToken = React.useRef(0);
  React.useEffect(() => {
    boundarySource()
      .states()
      .then(setStates, () => undefined);
  }, []);
  const ensureDistricts = React.useCallback((code: number) => {
    if (requested.current.has(code)) return;
    requested.current.add(code);
    boundarySource()
      .districts(code)
      .then(
        (list) => setDistrictsBy((m) => new Map(m).set(code, list)),
        () => requested.current.delete(code),
      );
  }, []);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const tilesOk = health[base] === "ok";
  const tilesFailed = health[base] === "failed";

  /* ───── indexes ───── */
  const parcels = data.parcels.features;
  const byId = React.useMemo(() => new Map(parcels.map((f) => [f.id, f])), [parcels]);
  const records = React.useMemo(() => parcels.filter((f) => f.properties.kind === "record"), [parcels]);
  const grid = React.useMemo(() => parcels.filter((f) => f.properties.kind === "grid"), [parcels]);
  const bboxes = React.useMemo(() => {
    const m = new Map<string, BBox>();
    const add = (id: string, pts: LngLat[]) => m.set(id, bboxOf(pts));
    for (const f of parcels) add(f.id, f.geometry.coordinates[0]);
    for (const f of data.zones.features) add(f.id, f.geometry.coordinates[0]);
    for (const f of data.hazardBuffers.features) add(f.id, f.geometry.coordinates[0]);
    for (const f of data.hazardLines.features) add(f.id, f.geometry.coordinates);
    for (const f of data.lakes.features) add(f.id, f.geometry.coordinates[0]);
    for (const f of data.layouts.features) add(f.id, f.geometry.coordinates[0]);
    for (const f of data.roads.features) add(f.id, f.geometry.coordinates);
    return m;
  }, [parcels, data]);

  /* ───── viewport helpers ───── */
  const mpp = metresPerPixel(view.center[1], view.zoom);
  const viewBox = React.useMemo<BBox | null>(() => {
    if (!size.width) return null;
    const a = toLngLat(-64, -64, view), b = toLngLat(size.width + 64, size.height + 64, view);
    return [a[0], b[1], b[0], a[1]];
  }, [toLngLat, view, size]);
  const visible = React.useCallback(
    (id: string) => {
      const b = bboxes.get(id);
      if (!b || !viewBox) return false;
      return !(b[2] < viewBox[0] || b[0] > viewBox[2] || b[3] < viewBox[1] || b[1] > viewBox[3]);
    },
    [bboxes, viewBox],
  );
  const pathOf = React.useCallback(
    (pts: LngLat[], closed = true) => {
      let d = "";
      for (let i = 0; i < pts.length; i++) {
        const p = toScreen(pts[i]);
        d += `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      }
      return closed ? d + "Z" : d;
    },
    [toScreen],
  );
  /** Zoom-0 world → screen transform for the cached boundary paths. */
  const world = React.useMemo(() => {
    const k = 2 ** view.zoom;
    const c = project(view.center, 0);
    return { k, tx: size.width / 2 - c.x * k, ty: size.height / 2 - c.y * k };
  }, [view, size]);
  const visibleStates = React.useMemo(() => (viewBox ? states.filter((f) => bboxIntersects(f.b, viewBox)) : []), [states, viewBox]);
  const districtZoom = view.zoom >= DISTRICT_ZOOM;
  /** States whose districts are drawn: every visible state once zoomed in, else the explored one. */
  const districtStates = React.useMemo(() => {
    if (!layers.districts || view.zoom >= BOUNDARY_MAX_ZOOM) return [] as number[];
    if (districtZoom) return visibleStates.map((f) => f.s);
    return focusState != null ? [focusState] : [];
  }, [layers.districts, view.zoom, districtZoom, visibleStates, focusState]);
  React.useEffect(() => {
    for (const s of districtStates) ensureDistricts(s);
  }, [districtStates, ensureDistricts]);

  /** Which boundary is under a point at the current zoom band (no tolerance: hover precision). */
  const boundaryAt = React.useCallback(
    (ll: LngLat) => {
      if (view.zoom >= BOUNDARY_MAX_ZOOM || !states.length) return null;
      const st = locateIn(states, ll, 0);
      if (!st) return null;
      if (districtStates.includes(st.s)) {
        const d = districtsBy.get(st.s);
        const hit = d ? locateIn(d, ll, 0) : null;
        if (hit) return { f: hit, state: st, level: "district" as const };
      }
      if (layers.states && !districtZoom) return { f: st, state: st, level: "state" as const };
      return null;
    },
    [view.zoom, states, districtStates, districtsBy, layers.states, districtZoom],
  );

  /** District under the map centre (zoom ≥ 7) — scopes sub-district / village search. */
  const searchContext = React.useMemo<SearchContext | null>(() => {
    if (view.zoom < 7 || !states.length) return null;
    const st = locateIn(states, view.center, 0);
    const d = st ? districtsBy.get(st.s) : undefined;
    const hit = d ? locateIn(d, view.center, 0) : null;
    return st && hit?.c != null ? { stateCode: st.s, stateName: st.n, districtCode: hit.c, districtName: hit.n } : null;
  }, [view.zoom, view.center, states, districtsBy]);

  /* ───── record clusters (national / state view) ───── */
  const clusters = React.useMemo(() => {
    const m = new Map<string, { city: string; ids: string[]; pts: LngLat[]; worst: ParcelProps["status"] }>();
    const rank = { RED_FLAG: 3, NEEDS_ACTION: 2, CLEAR: 1, UNVERIFIED: 0 } as const;
    for (const f of records) {
      const c = m.get(f.properties.city) ?? { city: f.properties.city, ids: [], pts: [], worst: "UNVERIFIED" as ParcelProps["status"] };
      c.ids.push(f.id);
      c.pts.push(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
      if (rank[f.properties.status] > rank[c.worst]) c.worst = f.properties.status;
      m.set(f.properties.city, c);
    }
    return [...m.values()].map((c) => ({ ...c, center: [c.pts.reduce((s, p) => s + p[0], 0) / c.pts.length, c.pts.reduce((s, p) => s + p[1], 0) / c.pts.length] as LngLat, bbox: bboxOf(c.pts) }));
  }, [records]);
  const clustered = view.zoom < CLUSTER_ZOOM;
  /** City clusters that would overlap on screen merge into one marker ("Noida · Gurugram"). */
  const screenClusters = React.useMemo(() => {
    if (!clustered) return [];
    const rank = { RED_FLAG: 3, NEEDS_ACTION: 2, CLEAR: 1, UNVERIFIED: 0 } as const;
    const out: { key: string; label: string; ids: string[]; worst: ParcelProps["status"]; p: { x: number; y: number }; bbox: GeoBBox; n: number }[] = [];
    for (const c of [...clusters].sort((a, b) => b.ids.length - a.ids.length)) {
      const p = toScreen(c.center);
      const near = out.find((o) => Math.abs(o.p.x - p.x) < 96 && Math.abs(o.p.y - p.y) < 30);
      if (near) {
        near.ids.push(...c.ids);
        near.label = `${near.label} · ${c.city}`;
        near.key += `|${c.city}`;
        if (rank[c.worst] > rank[near.worst]) near.worst = c.worst;
        near.bbox = [Math.min(near.bbox[0], c.bbox[0]), Math.min(near.bbox[1], c.bbox[1]), Math.max(near.bbox[2], c.bbox[2]), Math.max(near.bbox[3], c.bbox[3])];
        near.p = { x: (near.p.x * near.n + p.x) / (near.n + 1), y: (near.p.y * near.n + p.y) / (near.n + 1) };
        near.n++;
      } else out.push({ key: c.city, label: c.city, ids: [...c.ids], worst: c.worst, p, bbox: c.bbox, n: 1 });
    }
    return out;
  }, [clustered, clusters, toScreen]);
  const hitCluster = React.useCallback(
    (x: number, y: number) => {
      let best: (typeof screenClusters)[number] | null = null, bd = 24;
      for (const c of screenClusters) {
        const d = Math.hypot(c.p.x - x, c.p.y - y - 18);
        if (d < bd) (bd = d), (best = c);
      }
      return best;
    },
    [screenClusters],
  );

  /** Screen size (px) of a feature's bbox diagonal. */
  const screenSpan = React.useCallback(
    (id: string) => {
      const b = bboxes.get(id);
      if (!b) return 0;
      const a = toScreen([b[0], b[3]]), c = toScreen([b[2], b[1]]);
      return Math.hypot(c.x - a.x, c.y - a.y);
    },
    [bboxes, toScreen],
  );

  /* ───── resize ───── */
  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    setSize({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, [setSize]);

  /* ───── selection + camera ───── */
  // Mobile: sheet covers the bottom 58 %, search sits on top — centre the parcel in the strip between.
  const drawerOffset = React.useCallback(() => (mobile ? { x: 0, y: (120 + size.height * 0.42) / 2 - size.height / 2 } : { x: -DRAWER_W / 2, y: 0 }), [mobile, size.height]);

  const focusParcel = React.useCallback(
    (id: string, animate = true) => {
      const f = byId.get(id);
      if (!f) return;
      setSelectedId(id);
      const b = bboxes.get(id)!;
      const pad = 0.9; // show neighbours around the parcel
      const w = b[2] - b[0], h = b[3] - b[1];
      const grown: BBox = [b[0] - w * pad, b[1] - h * pad, b[2] + w * pad, b[3] + h * pad];
      const usableW = mobile ? size.width : Math.max(320, size.width - DRAWER_W);
      const usableH = mobile ? Math.max(160, size.height * 0.42 - 120 + 80) : size.height;
      const center: LngLat = ringCentroid(f.geometry.coordinates[0].slice(0, -1));
      let z = 21;
      for (; z > 12; z -= 0.25) {
        const k = 256 * 2 ** z;
        const pw = (Math.abs(grown[2] - grown[0]) / 360) * k;
        const ph = ((Math.abs(grown[3] - grown[1]) / 360) * k) / Math.cos((center[1] * Math.PI) / 180);
        if (pw < usableW - 80 && ph < usableH - 80) break;
      }
      z = Math.min(z, 20.75);
      if (animate) flyTo({ center, zoom: z }, { offset: drawerOffset() });
      else setView({ center, zoom: z });
    },
    [byId, bboxes, mobile, size, flyTo, setView, drawerOffset],
  );

  const regionFit = React.useCallback(
    (id: "PUNE" | "BLR", animate = true) => {
      const r = data.regions.find((x) => x.id === id);
      if (r) fitBounds(r.bbox, { pad: 40, maxZoom: 12, animate });
    },
    [data.regions, fitBounds],
  );

  // Initial view once the container has a size.
  const didInit = React.useRef(false);
  React.useEffect(() => {
    if (didInit.current || !size.width) return;
    didInit.current = true;
    if (focus && byId.has(focus)) focusParcel(focus, false);
    else if (startRegion) regionFit(startRegion, false);
    else fitBounds(INDIA_BBOX, { pad: 16, animate: false });
  }, [size.width, focus, byId, focusParcel, regionFit, startRegion, fitBounds]);

  /* ───── hit testing ───── */
  const hitTest = React.useCallback(
    (ll: LngLat): PFeature | null => {
      for (const f of records) if (pointInRing(ll, f.geometry.coordinates[0])) return f;
      if (layers.cadastral || view.zoom >= 16) for (const f of grid) if (pointInRing(ll, f.geometry.coordinates[0])) return f;
      return null;
    },
    [records, grid, layers.cadastral, view.zoom],
  );
  /** Record pins at low zoom: nearest pin within 14 px. */
  const hitPin = React.useCallback(
    (x: number, y: number): PFeature | null => {
      let best: PFeature | null = null, bd = 16;
      if (view.zoom < CLUSTER_ZOOM) return null;
      for (const f of records) {
        if (screenSpan(f.id) > 14) continue;
        const p = toScreen(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) (bd = d), (best = f);
      }
      return best;
    },
    [records, screenSpan, toScreen, view.zoom],
  );

  /** Point-in-polygon State → District, shown in the jurisdiction card. */
  const identifyAt = React.useCallback(
    (ll: LngLat, extra: Partial<JurisdictionState> = {}) => {
      const token = ++idToken.current;
      setJur({ ll, status: "loading", state: null, district: null, ...extra });
      identify(ll).then(
        (j) => {
          if (token !== idToken.current) return;
          if (j.state) ensureDistricts(j.state.s);
          setJur({ ll, status: "ready", ...j, ...extra });
        },
        () => token === idToken.current && setJur({ ll, status: "ready", state: null, district: null }),
      );
    },
    [ensureDistricts],
  );

  /** Click a State at the national view: fit it and load its Districts. */
  const exploreState = React.useCallback(
    (f: BoundaryFeature) => {
      setFocusState(f.s);
      ensureDistricts(f.s);
      setSelectedId(null);
      fitBounds(f.b, { pad: 40, maxZoom: 9.5 });
    },
    [ensureDistricts, fitBounds],
  );

  const dropPin = React.useCallback(
    (ll: LngLat, fly = false) => {
      const hit = hitTest(ll);
      let nearest: { id: string; m: number } | null = null;
      if (!hit || hit.properties.kind !== "record") {
        for (const f of records) {
          const m = haversineM(ll, ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
          if (m < 25_000 && (!nearest || m < nearest.m)) nearest = { id: f.id, m };
        }
      }
      setPin({ ll, hit: hit?.id ?? null, nearest });
      identifyAt(ll);
      if (hit) focusParcel(hit.id);
      else if (fly) flyTo({ center: ll, zoom: Math.max(view.zoom, 14) });
    },
    [hitTest, records, focusParcel, flyTo, view.zoom, identifyAt],
  );

  /* ───── pointer interaction ───── */
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const gesture = React.useRef<{ sx: number; sy: number; lx: number; ly: number; moved: boolean; pinch?: number; mid?: { x: number; y: number } } | null>(null);
  const lastClick = React.useRef<{ t: number; x: number; y: number } | null>(null);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = containerRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const finishMeasure = React.useCallback(() => setMeasure((m) => ({ ...m, done: m.pts.length >= 2 })), []);

  const handleClick = (x: number, y: number) => {
    const ll = toLngLat(x, y);
    const now = performance.now();
    const dbl = lastClick.current && now - lastClick.current.t < 320 && Math.hypot(lastClick.current.x - x, lastClick.current.y - y) < 8;
    lastClick.current = { t: now, x, y };
    if (mode === "distance" || mode === "area") {
      if (dbl) return finishMeasure();
      setMeasure((m) => (m.done ? { pts: [ll], done: false } : { pts: [...m.pts, ll], done: false }));
      return;
    }
    if (dbl) return zoomAround(1, x, y);
    if (mode === "pin") return dropPin(ll);
    const c = hitCluster(x, y);
    if (c) {
      setSelectedId(null);
      return c.ids.length === 1 ? focusParcel(c.ids[0]) : fitBounds(c.bbox, { pad: 90, maxZoom: 12.5 });
    }
    const f = hitPin(x, y) ?? hitTest(ll);
    if (f) {
      setPin(null);
      setJur(null);
      focusParcel(f.id);
      return;
    }
    if (selectedId) return setSelectedId(null);
    const b = boundaryAt(ll);
    if (b?.level === "state") return exploreState(b.f);
    if (b) return dropPin(ll);
    setPin(null);
    setJur(null);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) gesture.current = { sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false };
    else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { ...(gesture.current ?? { sx: 0, sy: 0, lx: 0, ly: 0 }), moved: true, pinch: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = local(e);
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, p);
      const g = gesture.current;
      if (!g) return;
      if (pointers.current.size >= 2 && g.pinch && g.mid) {
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        panBy(mid.x - g.mid.x, mid.y - g.mid.y);
        zoomAround(Math.log2(d / g.pinch), mid.x, mid.y);
        g.pinch = d;
        g.mid = mid;
        return;
      }
      if (!g.moved && Math.hypot(p.x - g.sx, p.y - g.sy) > 5) g.moved = true;
      if (g.moved) {
        panBy(p.x - g.lx, p.y - g.ly);
        setHover(null);
        setBHover(null);
      }
      g.lx = p.x;
      g.ly = p.y;
      return;
    }
    // hover (mouse / pen only)
    if (e.pointerType === "touch") return;
    const ll = toLngLat(p.x, p.y);
    setCursor(ll);
    if (mode === "distance" || mode === "area") {
      setBHover(null);
      return setHover(null);
    }
    const cl = hitCluster(p.x, p.y);
    const f = cl ? null : hitPin(p.x, p.y) ?? hitTest(ll);
    setHover(f ? { id: f.id, x: p.x, y: p.y } : null);
    const b = f || cl ? null : boundaryAt(ll);
    setBHover(b ? { ...b, x: p.x, y: p.y } : null);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
      if (g && !g.moved && wasSingle) {
        const p = local(e);
        handleClick(p.x, p.y);
      }
    }
  };

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const k = e.deltaMode === 1 ? 0.06 : e.ctrlKey ? 0.012 : 0.0028;
      zoomAround(Math.max(-1, Math.min(1, -e.deltaY * k)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 90;
    const map: Record<string, () => void> = {
      ArrowLeft: () => panBy(step, 0),
      ArrowRight: () => panBy(-step, 0),
      ArrowUp: () => panBy(0, step),
      ArrowDown: () => panBy(0, -step),
      "+": () => zoomAround(1),
      "=": () => zoomAround(1),
      "-": () => zoomAround(-1),
      Escape: () => {
        if (measure.pts.length) setMeasure({ pts: [], done: false });
        else if (selectedId) setSelectedId(null);
        else if (jur) {
          setJur(null);
          setPin(null);
        } else if (mode !== "inspect") setMode("inspect");
      },
    };
    if (map[e.key]) {
      e.preventDefault();
      map[e.key]();
    }
  };

  const changeMode = (m: MapMode) => {
    setMode(m);
    setMeasure({ pts: [], done: false });
    if (m !== "pin") {
      setPin(null);
      setJur(null);
    }
    if (m === "distance" || m === "area") setSelectedId(null);
  };

  const onHealth = React.useCallback((h: TileHealth) => setHealth((s) => (s[base] === h ? s : { ...s, [base]: h })), [base]);

  /** Search / "Jump to" pick on the LGD hierarchy: fit it and open its jurisdiction card. */
  const jumpTo = async (a: AreaPick | null) => {
    setSelectedId(null);
    setPin(null);
    if (!a) {
      setFocusState(null);
      setJur(null);
      fitBounds(INDIA_BBOX, { pad: 16 });
      return;
    }
    const st = states.find((f) => f.s === a.stateCode) ?? null;
    if (a.level === "state") {
      setJur(null);
      if (st) exploreState(st);
      return;
    }
    ensureDistricts(a.stateCode);
    setFocusState(a.stateCode);
    const list = await boundarySource()
      .districts(a.stateCode)
      .catch(() => [] as BoundaryFeature[]);
    const d = list.find((x) => x.c === a.districtCode) ?? null;
    // LGD districts created after the boundary vintage have no polygon yet: fall back to the State.
    const district: BoundaryFeature | null = d ?? (st && a.districtCode != null ? { ...st, c: a.districtCode, n: a.level === "district" ? a.label : st.n, p: [] } : null);
    const target = d ?? st;
    // Desktop: the jurisdiction card covers the left ~26rem, so centre the area in the space to its right.
    if (target) fitBounds(target.b, { pad: mobile ? 40 : 230, maxZoom: a.level === "district" ? 10.5 : 11.5, offset: mobile ? { x: 0, y: 60 } : { x: 200, y: 20 } });
    if (target)
      setJur({ ll: target.l, status: "ready", state: st, district, subDistrictCode: a.subCode ?? null, villageCode: a.villageCode ?? null, approximate: true });
  };

  const pinParcels = React.useMemo(() => {
    if (!pin) return null;
    const lab = (id: string) => {
      const f = byId.get(id);
      return f ? `${f.properties.survey}, ${f.properties.village}` : id;
    };
    return { hit: pin.hit ? { id: pin.hit, label: lab(pin.hit) } : null, nearest: pin.nearest ? { ...pin.nearest, label: lab(pin.nearest.id) } : null };
  }, [pin, byId]);

  /* ───── derived render data ───── */
  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const detail = selected?.properties.recordId ? data.details[selected.properties.recordId] ?? null : null;

  // Selecting a parcel on the map makes it the active plot for every other tab.
  const { setParcel } = useSelectedParcel();
  const statesFile = useStateRulesFile();
  React.useEffect(() => {
    if (!selected) return;
    const p = selected.properties;
    const rec = p.recordId ? getRecordById(p.recordId) : undefined;
    if (rec) return setParcel(parcelFromRecord(rec, "map"));
    if (!p.lgd) return;
    setParcel({
      stateCode: p.lgd.state,
      stateName: statesFile?.states.find((x) => x.stateCode === p.lgd!.state)?.stateName ?? p.stateCode,
      districtCode: p.lgd.district,
      districtName: p.district,
      subDistrictName: p.taluka,
      villageName: p.village,
      surveyNumber: p.survey,
      source: "map",
    });
  }, [selected, setParcel, statesFile]);
  const hovered = hover ? byId.get(hover.id) : null;
  const vectorBase = !tilesOk;
  const dark = base === "satellite" && (tilesOk || vectorBase);
  const ink = dark ? "#FFFFFF" : "#0F3D3E";
  const halo = dark ? "rgba(7,31,32,0.85)" : "rgba(255,255,255,0.92)";

  const measureLen = React.useMemo(() => {
    const pts = measure.pts.length && !measure.done && cursor && (mode === "distance" || mode === "area") ? [...measure.pts, cursor] : measure.pts;
    const closed = mode === "area" && pts.length >= 3 ? [...pts, pts[0]] : pts;
    return {
      pts,
      length: pathLengthM(closed),
      area: mode === "area" && pts.length >= 3 ? ringAreaSqm(pts) : 0,
      segment: pts.length >= 2 ? haversineM(pts[pts.length - 2], pts[pts.length - 1]) : null,
    };
  }, [measure, cursor, mode]);

  const textProps = { paintOrder: "stroke" as const, stroke: halo, strokeWidth: 3.5, strokeLinejoin: "round" as const };

  /* ───── render ───── */
  const showGrid = layers.cadastral && view.zoom >= 14;
  const showZones = layers.cdp && view.zoom >= 12;
  const showBuffers = view.zoom >= 11.5;

  return (
    <div className={cn("relative isolate h-full w-full overflow-hidden bg-[#dfe6dc]", className)}>
      <div
        ref={containerRef}
        tabIndex={0}
        role="application"
        aria-roledescription="map"
        aria-label={`${t("map.title")} — ${t("map.pinHint")}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") {
            setHover(null);
            setBHover(null);
            setCursor(null);
          }
        }}
        onKeyDown={onKeyDown}
        className={cn(
          "absolute inset-0 touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400",
          mode === "inspect" ? (hover ? "cursor-pointer" : "cursor-grab active:cursor-grabbing") : "cursor-crosshair",
        )}
      >
        {/* vector base (always underneath; it is the whole base when tiles are unavailable) */}
        <VectorBase base={base} full={vectorBase} view={view} width={size.width} height={size.height} data={data} pathOf={pathOf} toScreen={toScreen} grid={grid} visible={visible} land={states} world={world} />

        {!tilesFailed && <TileLayer key={base} base={base} view={view} width={size.width} height={size.height} onHealth={onHealth} />}

        <svg className="pointer-events-none absolute inset-0 h-full w-full" width={size.width} height={size.height} aria-hidden>
          <defs>
            <pattern id="hatch-flag" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="rgba(220,38,38,0.10)" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(220,38,38,0.45)" strokeWidth="2" />
            </pattern>
            <pattern id="hatch-water" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="8" height="8" fill="rgba(14,165,233,0.14)" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(14,165,233,0.40)" strokeWidth="1.5" />
            </pattern>
            <filter id="parcel-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>

          {/* State + District boundaries (zoom-banded, cached world paths) */}
          {size.width > 0 && view.zoom < BOUNDARY_MAX_ZOOM + 1.5 && (
            <BoundaryLayer
              states={visibleStates}
              districts={districtStates.flatMap((c) => districtsBy.get(c) ?? [])}
              showStates={layers.states}
              world={world}
              zoom={view.zoom}
              toScreen={toScreen}
              dark={dark}
              hover={bHover ? { f: bHover.f, level: bHover.level } : null}
              focusState={focusState}
              picked={jur?.status === "ready" ? jur.district : null}
              textProps={textProps}
            />
          )}

          {/* CDP land-use zones */}
          {showZones &&
            data.zones.features.filter((f) => visible(f.id)).map((f) => {
              const c = toScreen(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
              const big = screenSpan(f.id) > 140 && view.zoom < 16;
              return (
                <g key={f.id}>
                  <path d={pathOf(f.geometry.coordinates[0])} fill={ZONE_FILL[f.properties.zone]} fillOpacity={0.16} stroke={ZONE_FILL[f.properties.zone]} strokeOpacity={0.6} strokeWidth={1} strokeDasharray="6 4" />
                  {big && (
                    <text x={c.x} y={c.y} textAnchor="middle" className="font-display" fontSize={12} fontWeight={800} fill={ZONE_FILL[f.properties.zone]} {...textProps}>
                      {f.properties.code}-Zone
                    </text>
                  )}
                </g>
              );
            })}

          {/* water bodies (always) + buffers */}
          {data.lakes.features.filter((f) => visible(f.id)).map((f) => (
            <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill={dark ? "rgba(56,189,248,0.35)" : "rgba(125,211,252,0.65)"} stroke="#0EA5E9" strokeWidth={1} />
          ))}
          {showBuffers &&
            data.hazardBuffers.features
              .filter((f) => visible(f.id) && ((f.properties.kind !== "RING_ROAD" && layers.flood) || (f.properties.kind === "RING_ROAD" && layers.cdp)))
              .map((f) => (
                <path
                  key={f.id}
                  d={pathOf(f.geometry.coordinates[0])}
                  fill={f.properties.kind === "RING_ROAD" ? "rgba(124,58,237,0.12)" : "url(#hatch-water)"}
                  stroke={f.properties.kind === "RING_ROAD" ? "#7C3AED" : "#0284C7"}
                  strokeOpacity={0.55}
                  strokeWidth={1}
                  strokeDasharray={f.properties.kind === "LAKE" ? "3 3" : undefined}
                />
              ))}
          {data.hazardLines.features
            .filter((f) => visible(f.id) && (f.properties.kind === "RING_ROAD" ? layers.cdp : layers.flood))
            .map((f) => {
              const road = f.properties.kind === "RING_ROAD";
              const w = road ? Math.max(3, 30 / mpp) : Math.max(2, 6 / mpp);
              const coords = f.geometry.coordinates;
              const mid = toScreen(coords[Math.floor(coords.length * 0.62)]);
              return (
                <g key={f.id}>
                  {road && <path d={pathOf(coords, false)} fill="none" stroke="#fff" strokeOpacity={0.9} strokeWidth={w + 3} strokeLinecap="round" />}
                  <path
                    d={pathOf(coords, false)}
                    fill="none"
                    stroke={road ? "#7C3AED" : "#0284C7"}
                    strokeWidth={w}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={road ? `${Math.max(8, w * 2)} ${Math.max(5, w)}` : undefined}
                  />
                  {view.zoom >= 13.5 && (
                    <text x={mid.x} y={mid.y - w / 2 - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill={road ? "#6D28D9" : "#0369A1"} {...textProps}>
                      {L(f.properties.name)}
                    </text>
                  )}
                </g>
              );
            })}

          {/* RERA layouts */}
          {layers.rera &&
            data.layouts.features.filter((f) => visible(f.id)).map((f) => {
              const ring = f.geometry.coordinates[0];
              const top = ring.reduce((a, b) => (b[1] > a[1] ? b : a));
              const p = toScreen(top);
              const big = screenSpan(f.id) > 60;
              return (
                <g key={f.id}>
                  <path d={pathOf(ring)} fill="rgba(192,38,211,0.08)" stroke="#C026D3" strokeWidth={2} strokeDasharray="7 4" />
                  {big && (
                    <g transform={`translate(${p.x},${p.y - 10})`}>
                      <text textAnchor="middle" fontSize={11} fontWeight={800} fill="#A21CAF" {...textProps}>
                        {f.properties.name}
                      </text>
                      <text y={13} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#86198F" {...textProps} className="num">
                        {f.properties.reraId}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* access roads */}
          {view.zoom >= 15 &&
            data.roads.features.filter((f) => visible(f.id)).map((f) => {
              const w = Math.max(2.5, f.properties.widthM / mpp);
              return (
                <g key={f.id}>
                  <path d={pathOf(f.geometry.coordinates, false)} fill="none" stroke={dark ? "rgba(15,23,42,0.55)" : "#CBD5E1"} strokeWidth={w + 2} strokeLinecap="round" strokeLinejoin="round" />
                  <path d={pathOf(f.geometry.coordinates, false)} fill="none" stroke={dark ? "#E7E5E4" : "#FFFFFF"} strokeOpacity={dark ? 0.85 : 1} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              );
            })}

          {/* cadastral grid (Tippan / FMB) */}
          {showGrid &&
            grid.filter((f) => visible(f.id)).map((f) => {
              const span = screenSpan(f.id);
              if (span < 10) return null;
              const isHover = hover?.id === f.id || selectedId === f.id;
              const c = toScreen(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
              return (
                <g key={f.id}>
                  <path
                    d={pathOf(f.geometry.coordinates[0])}
                    fill={isHover ? (dark ? "rgba(255,255,255,0.14)" : "rgba(15,61,62,0.08)") : "transparent"}
                    stroke={selectedId === f.id ? ink : dark ? "rgba(255,255,255,0.75)" : "rgba(51,65,85,0.6)"}
                    strokeWidth={selectedId === f.id ? 2.5 : 1}
                  />
                  {span > 70 && (
                    <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={dark ? "rgba(255,255,255,0.9)" : "#334155"} {...textProps} strokeWidth={2.5} className="num">
                      {f.properties.survey.replace(/^(Gat|S\. No\.|Sy\. No\.) /, "")}
                    </text>
                  )}
                </g>
              );
            })}

          {/* verified record parcels */}
          {records.filter((f) => visible(f.id)).map((f) => {
            const span = screenSpan(f.id);
            if (span < 10) return null;
            const s = f.properties.status;
            const col = STATUS_COLOR[s];
            const sel = selectedId === f.id;
            const hov = hover?.id === f.id;
            const d = pathOf(f.geometry.coordinates[0]);
            const c = toScreen(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
            return (
              <g key={f.id}>
                {(sel || s === "RED_FLAG") && <path d={d} fill="none" stroke={col} strokeWidth={sel ? 10 : 6} strokeOpacity={sel ? 0.45 : 0.3} filter="url(#parcel-glow)" />}
                <path d={d} fill={s === "RED_FLAG" ? "url(#hatch-flag)" : col} fillOpacity={s === "RED_FLAG" ? 1 : sel ? 0.3 : hov ? 0.26 : 0.18} stroke={col} strokeWidth={sel ? 3.5 : hov ? 3 : 2.5} strokeLinejoin="round" />
                {span > 110 && !sel && (
                  <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize={11.5} fontWeight={800} fill={ink} {...textProps} className="num">
                    {f.properties.survey}
                  </text>
                )}
              </g>
            );
          })}

          {/* selected: ground outline + edge dimension labels */}
          {selected && detail && screenSpan(selected.id) > 30 && (
            <path d={pathOf(detail.ground)} fill="none" stroke={ink} strokeOpacity={0.9} strokeWidth={1.5} strokeDasharray="5 4" />
          )}
          {selected && showEdges && <EdgeLabels feature={selected} toScreen={toScreen} textProps={textProps} ink={ink} />}

          {/* measurement */}
          {measureLen.pts.length > 0 && (
            <MeasureLayer pts={measureLen.pts} closed={mode === "area"} done={measure.done} toScreen={toScreen} pathOf={pathOf} textProps={textProps} />
          )}

          {/* region place labels when zoomed out */}
          {view.zoom < 13 &&
            view.zoom >= 8 &&
            data.context.places.map((p) => {
              const s = toScreen(p.center);
              if (s.x < -50 || s.y < -20 || s.x > size.width + 50 || s.y > size.height + 20) return null;
              return (
                <g key={p.name}>
                  <circle cx={s.x} cy={s.y} r={2.5} fill={ink} />
                  <text x={s.x + 6} y={s.y + 4} fontSize={/City$/.test(p.name) ? 13 : 11} fontWeight={/City$/.test(p.name) ? 800 : 600} fill={ink} {...textProps}>
                    {p.name}
                  </text>
                </g>
              );
            })}
        </svg>

        {/* national / state view: one marker per sample cluster */}
        {clustered &&
          screenClusters.map((c) => {
            const p = c.p;
            if (p.x < -40 || p.y < -60 || p.x > size.width + 40 || p.y > size.height + 20) return null;
            return (
              <div key={c.key} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: p.x, top: p.y }}>
                <div className="flex flex-col items-center">
                  <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-white bg-white/95 py-0.5 pl-1 pr-2 text-[11px] font-bold text-slate-800 shadow-md ring-1 ring-black/5">
                    <span className="flex size-5 items-center justify-center rounded-full text-[10px] text-white num" style={{ background: STATUS_COLOR[c.worst] }}>
                      {c.ids.length}
                    </span>
                    {c.label}
                  </span>
                  <span className="h-2 w-0.5 bg-slate-700/70" />
                </div>
              </div>
            );
          })}

        {/* record pins when parcels are too small to see */}
        {!clustered && records.map((f) => {
          if (screenSpan(f.id) > 14) return null;
          const p = toScreen(ringCentroid(f.geometry.coordinates[0].slice(0, -1)));
          if (p.x < -20 || p.y < -40 || p.x > size.width + 20 || p.y > size.height + 20) return null;
          const s = f.properties.status;
          return (
            <div key={f.id} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: p.x, top: p.y }}>
              <div className="relative flex flex-col items-center">
                {view.zoom >= 10.5 && (
                  <span className="mb-1 whitespace-nowrap rounded-md bg-white/95 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-800 shadow-sm ring-1 ring-black/5">
                    <span className="num">{f.properties.survey}</span> · {f.properties.village}
                  </span>
                )}
                <span className="relative flex size-7 items-center justify-center rounded-full border-2 border-white shadow-md" style={{ background: STATUS_COLOR[s] }}>
                  {s === "RED_FLAG" && <span className="absolute inset-0 rounded-full motion-safe:animate-pulse-ring" style={{ background: STATUS_COLOR[s] }} />}
                  <MapPin className="relative size-3.5 text-white" />
                </span>
                <span className="-mt-0.5 h-2 w-0.5 rounded-b bg-slate-700/70" />
              </div>
            </div>
          );
        })}

        {/* dropped pin */}
        {pin && (
          <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: toScreen(pin.ll).x, top: toScreen(pin.ll).y }}>
            <div className="flex animate-pin-drop flex-col items-center">
              <span className="flex size-9 items-center justify-center rounded-full rounded-br-none bg-brand-800 shadow-lg ring-2 ring-white [transform:rotate(45deg)]">
                <Crosshair className="size-4 -rotate-45 text-white" />
              </span>
              <span className="mt-1 h-1.5 w-4 rounded-full bg-black/30 blur-[1px]" />
            </div>
          </div>
        )}
      </div>

      {/* hover tooltip */}
      {hovered && hover && hovered.id !== selectedId && (
        <ParcelTooltip feature={hovered} x={hover.x} y={hover.y} width={size.width} />
      )}
      {!hovered && bHover && <BoundaryTooltip hit={bHover} width={size.width} />}

      {/* ───── floating UI ───── */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[25] flex items-start justify-between gap-3">
        <div className="pointer-events-auto">
          <MapSearch
            gazetteer={data.gazetteer}
            states={states}
            context={searchContext}
            pinMode={mode === "pin"}
            onPinMode={() => changeMode(mode === "pin" ? "inspect" : "pin")}
            onFeatured={(id) => {
              setSelectedId(null);
              regionFit(id);
            }}
            onArea={(a) => void jumpTo(a)}
            onPick={(g) => {
              if (g.kind === "parcel" && g.recordId) {
                setPin(null);
                setJur(null);
                focusParcel(g.recordId);
              } else {
                setSelectedId(null);
                flyTo({ center: g.center, zoom: g.zoom });
              }
            }}
            onCoords={(ll) => {
              setMode("pin");
              dropPin(ll, true);
            }}
          />
          <AnimatePresence>
            {(mode === "pin" || jur) && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-1 w-[min(25rem,calc(100vw-1.5rem))]">
                <JurisdictionCard
                  jur={jur}
                  parcel={pinParcels}
                  onZoomDistrict={(f) => fitBounds(f.b, { pad: 48, maxZoom: 12 })}
                  onFlyParcel={(id) => focusParcel(id)}
                  onClose={() => {
                    setJur(null);
                    setPin(null);
                    if (mode === "pin") changeMode("inspect");
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!mobile && (
          <div className={cn("pointer-events-auto transition-opacity", selected && "pointer-events-none opacity-0")}>
            <OverlayPanel layers={layers} onToggle={(k) => setLayers((l) => ({ ...l, [k]: !l[k] }))} defaultOpen />
          </div>
        )}
      </div>

      <div className={cn("pointer-events-auto absolute right-3 z-20 transition-[right]", mobile ? "top-[7.6rem]" : "bottom-[4.75rem]", selected && !mobile && "right-[27.5rem]")}>
        <MapToolbar mode={mode} onMode={changeMode} onZoom={(d) => zoomAround(d)} />
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-end justify-between gap-3">
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          {mobile && <OverlayPanel layers={layers} onToggle={(k) => setLayers((l) => ({ ...l, [k]: !l[k] }))} defaultOpen={false} />}
          {(mode === "distance" || mode === "area") && (
            <MeasurePanel
              mode={mode}
              lengthM={measureLen.length}
              segmentM={measureLen.segment}
              areaSqm={measureLen.area}
              points={measure.pts.length}
              done={measure.done}
              onUndo={() => setMeasure((m) => ({ pts: m.pts.slice(0, -1), done: false }))}
              onClear={() => setMeasure({ pts: [], done: false })}
              onDone={finishMeasure}
              onClose={() => changeMode("inspect")}
            />
          )}
          <BaseSwitcher base={base} onChange={setBase} offline={tilesFailed} />
        </div>
        <div className={cn("hidden transition-[margin] sm:block", selected && !mobile && "mr-[27rem]")}>
          <ScaleBar
            mpp={mpp}
            cursor={cursor}
            attribution={[tilesFailed ? "ZameenCheck vector base · indicative geometry" : BASEMAPS[base].attribution, (layers.states || layers.districts) && view.zoom < BOUNDARY_MAX_ZOOM ? BOUNDARY_ATTRIBUTION : null, t("footer.mapLegal")].filter(Boolean).join(" · ")}
          />
        </div>
      </div>

      <AnimatePresence>
        {selected && (
          <ParcelDrawer
            key="drawer"
            feature={selected}
            detail={detail}
            showEdges={showEdges}
            onShowEdges={setShowEdges}
            onClose={() => {
              setSelectedId(null);
              containerRef.current?.focus({ preventScroll: true });
            }}
            mobile={mobile}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────────────────── sub-components ───────────────────────── */

function ParcelTooltip({ feature, x, y, width }: { feature: PFeature; x: number; y: number; width: number }) {
  const { t } = useI18n();
  const p = feature.properties;
  const a = areaParts(p.areaSqm);
  const left = x + 260 > width ? x - 250 : x + 16;
  return (
    <div className="pointer-events-none absolute z-30 w-[15rem] rounded-xl border border-white/70 bg-white/95 p-3 shadow-glass backdrop-blur" style={{ left, top: y + 14 }} role="tooltip">
      <div className="flex items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[p.status] }} />
        <p className="num truncate text-sm font-bold text-brand-900">{p.survey}</p>
      </div>
      <p className="mt-0.5 truncate text-xs text-slate-500">
        {p.village}, {p.taluka}
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
        <dt className="text-slate-500">{t("map.areaTotal")}</dt>
        <dd className="num text-right font-semibold text-slate-800">{a.sqft} sq ft</dd>
        <dt />
        <dd className="num text-right font-semibold text-slate-800">{a.local}</dd>
        <dt className="text-slate-500">{t("map.landClass")}</dt>
        <dd className="text-right font-semibold text-slate-800">{t(`class.${p.landClass}` as DictKey)}</dd>
      </dl>
      {p.status !== "UNVERIFIED" && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] font-semibold" style={{ color: STATUS_COLOR[p.status] }}>
          {t(`map.status.${p.status}` as DictKey)}
        </p>
      )}
    </div>
  );
}

function EdgeLabels({
  feature,
  toScreen,
  textProps,
  ink,
}: {
  feature: PFeature;
  toScreen: (ll: LngLat) => { x: number; y: number };
  textProps: Record<string, unknown>;
  ink: string;
}) {
  const ring = feature.geometry.coordinates[0];
  const edges = ringEdges(ring);
  const pts = ring.slice(0, -1).map((ll) => toScreen(ll));
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  return (
    <g>
      {edges.map((e) => {
        const a = pts[e.i], b = pts[(e.i + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 72) return null;
        let ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        // push the label outward, away from the centroid
        const nx = mx - c.x, ny = my - c.y, nl = Math.hypot(nx, ny) || 1;
        const ox = mx + (nx / nl) * 14, oy = my + (ny / nl) * 14;
        const l = lengthParts(e.m);
        return (
          <g key={e.i} transform={`translate(${ox},${oy}) rotate(${ang})`}>
            <text textAnchor="middle" dominantBaseline="middle" fontSize={11.5} fontWeight={800} fill={ink} {...textProps} className="num">
              {l.primary}
              <tspan fontSize={9.5} fontWeight={600} dx={4} fillOpacity={0.8}>
                {l.secondary}
              </tspan>
            </text>
          </g>
        );
      })}
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={ink} strokeWidth={1.5} />
      ))}
    </g>
  );
}

function MeasureLayer({
  pts,
  closed,
  done,
  toScreen,
  pathOf,
  textProps,
}: {
  pts: LngLat[];
  closed: boolean;
  done: boolean;
  toScreen: (ll: LngLat) => { x: number; y: number };
  pathOf: (pts: LngLat[], closed?: boolean) => string;
  textProps: Record<string, unknown>;
}) {
  const s = pts.map((p) => toScreen(p));
  return (
    <g>
      {closed && pts.length >= 3 && <path d={pathOf(pts)} fill="rgba(250,204,21,0.22)" stroke="none" />}
      <path d={pathOf(pts, closed && pts.length >= 3)} fill="none" stroke="#0B2E2F" strokeWidth={5} strokeOpacity={0.35} strokeLinejoin="round" />
      <path d={pathOf(pts, closed && pts.length >= 3)} fill="none" stroke="#FACC15" strokeWidth={2.5} strokeDasharray={done ? undefined : "8 5"} strokeLinejoin="round" />
      {s.slice(1).map((p, i) => {
        const a = s[i];
        const len = Math.hypot(p.x - a.x, p.y - a.y);
        if (len < 60) return null;
        const m = haversineM(pts[i], pts[i + 1]);
        return (
          <text key={i} x={(a.x + p.x) / 2} y={(a.y + p.y) / 2 - 8} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0B2E2F" {...textProps} stroke="#FEF9C3" className="num">
            {lengthParts(m).primary}
          </text>
        );
      })}
      {s.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === s.length - 1 && !done ? 3 : 4.5} fill="#FACC15" stroke="#0B2E2F" strokeWidth={1.5} />
      ))}
    </g>
  );
}

/* ───────────────────────── built-in vector base ───────────────────────── */

const FIELD_TONES = ["#4f6b3a", "#5d7742", "#6f7d45", "#7d7448", "#58703e", "#836f4a", "#647a40"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Cartographic base drawn from the bundled context data. Always rendered so
 * the map is never blank; when live tiles load they paint over it.
 */
function VectorBase({
  base,
  full,
  view,
  width,
  height,
  data,
  pathOf,
  toScreen,
  grid,
  visible,
  land,
  world,
}: {
  base: BaseMap;
  full: boolean;
  view: MapView;
  width: number;
  height: number;
  data: LandMapData;
  pathOf: (pts: LngLat[], closed?: boolean) => string;
  toScreen: (ll: LngLat) => { x: number; y: number };
  grid: PFeature[];
  visible: (id: string) => boolean;
  /** State polygons: painted as land over a sea-toned base when tiles are unavailable. */
  land: BoundaryFeature[];
  world: { k: number; tx: number; ty: number };
}) {
  if (!width) return null;
  const sat = base === "satellite", terrain = base === "terrain";
  const bg = sat ? "#3f5230" : terrain ? "#EEEADB" : "#F1EEE6";
  const origin = toScreen([0, 0]);
  const tx = ((origin.x % 512) + 512) % 512, ty = ((origin.y % 512) + 512) % 512;
  const roadColor = sat ? "rgba(231,229,228,0.75)" : "#FFFFFF";
  const roadCase = sat ? "rgba(28,25,23,0.5)" : terrain ? "#D6CCB0" : "#D9D4C7";
  const rw = Math.max(2, Math.min(14, 2 ** (view.zoom - 9.5)));
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" width={width} height={height} aria-hidden>
      <defs>
        <filter id="vb-noise" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={sat ? 0.0117 : 0.0195} numOctaves={3} seed={7} stitchTiles="stitch" />
          <feColorMatrix
            values={sat ? "0 0 0 0 0.30  0 0 0 0 0.36  0 0 0 0 0.20  0 0 0 0.75 -0.15" : terrain ? "0 0 0 0 0.62  0 0 0 0 0.56  0 0 0 0 0.40  0 0 0 0.55 -0.2" : "0 0 0 0 0.8  0 0 0 0 0.78  0 0 0 0 0.72  0 0 0 0.25 -0.1"}
          />
        </filter>
        <pattern id="vb-tex" width="512" height="512" patternUnits="userSpaceOnUse" patternTransform={`translate(${tx} ${ty})`}>
          <rect width="512" height="512" filter="url(#vb-noise)" />
        </pattern>
        {terrain && (
          <pattern id="vb-contour" width="512" height="512" patternUnits="userSpaceOnUse" patternTransform={`translate(${tx} ${ty})`}>
            {[0, 1, 2].map((k) =>
              Array.from({ length: 9 }, (_, i) => (
                <ellipse key={`${k}-${i}`} cx={[140, 380, 260][k]} cy={[150, 330, 470][k]} rx={24 + i * 26} ry={16 + i * 19} fill="none" stroke="#B9A57A" strokeOpacity={i % 4 === 0 ? 0.65 : 0.35} strokeWidth={i % 4 === 0 ? 1.2 : 0.7} transform={`rotate(${[-20, 35, 10][k]} ${[140, 380, 260][k]} ${[150, 330, 470][k]})`} />
              )),
            )}
          </pattern>
        )}
      </defs>
      {full && land.length > 0 && view.zoom < 12 ? (
        <>
          <rect width={width} height={height} fill={sat ? "#1d3b4a" : terrain ? "#C9DCE3" : "#CFE0E8"} />
          <g transform={`translate(${world.tx} ${world.ty}) scale(${world.k})`}>
            {land.map((f) => (
              <path key={f.s} d={worldPath(f)} fill={bg} fillRule="evenodd" />
            ))}
          </g>
        </>
      ) : (
        <rect width={width} height={height} fill={bg} />
      )}
      <rect width={width} height={height} fill="url(#vb-tex)" />
      {terrain && <rect width={width} height={height} fill="url(#vb-contour)" />}

      {full && (
        <>
          {/* satellite-style field patchwork from the cadastral lattice */}
          {sat &&
            view.zoom >= 14 &&
            grid.filter((f) => visible(f.id)).map((f) => (
              <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill={FIELD_TONES[hash(f.id) % FIELD_TONES.length]} fillOpacity={0.85} />
            ))}
          {!sat && view.zoom >= 14 && grid.filter((f) => visible(f.id)).map((f) => <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill={terrain ? "#E6DFC8" : "#ECE8DE"} stroke="#DDD6C6" strokeWidth={0.6} />)}

          {view.zoom < 14 && data.context.rivers.map((r) => (
            <path key={r.name} d={pathOf(r.coordinates, false)} fill="none" stroke={sat ? "#2B5C73" : "#9CC9E3"} strokeWidth={Math.max(2, rw * 0.9)} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {view.zoom < 14 && data.context.roads.map((r) => (
            <g key={r.name}>
              <path d={pathOf(r.coordinates, false)} fill="none" stroke={roadCase} strokeWidth={rw + 2} strokeLinecap="round" strokeLinejoin="round" />
              <path d={pathOf(r.coordinates, false)} fill="none" stroke={base === "street" ? "#FCD9A4" : roadColor} strokeWidth={rw} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))}
          {view.zoom >= 9.5 &&
            view.zoom < 13 &&
            data.context.roads.map((r) => {
              const p = toScreen(r.coordinates[Math.floor(r.coordinates.length / 2)]);
              return (
                <text key={`l-${r.name}`} x={p.x} y={p.y - rw} textAnchor="middle" fontSize={10} fontWeight={600} fill={sat ? "#F5F5F4" : "#78716C"} paintOrder="stroke" stroke={sat ? "rgba(0,0,0,0.6)" : "#fff"} strokeWidth={3}>
                  {r.name}
                </text>
              );
            })}
        </>
      )}
    </svg>
  );
}

/* ───────────────────────── State / District boundaries ───────────────────────── */

/**
 * Zoom-banded administrative boundaries. Paths are cached in zoom-0 world
 * pixels and placed with one transform, so panning never re-projects them;
 * strokes stay a constant width via non-scaling-stroke.
 *   zoom 4–6.4   State outlines + names, hover highlight, click → explore
 *   zoom 6.4–11  District outlines + names (lazy per State), hover tooltip
 *   zoom 11+     outlines fade; village cadastre + parcels take over
 */
function BoundaryLayer({
  states,
  districts,
  showStates,
  world,
  zoom,
  toScreen,
  dark,
  hover,
  focusState,
  picked,
  textProps,
}: {
  states: BoundaryFeature[];
  districts: BoundaryFeature[];
  showStates: boolean;
  world: { k: number; tx: number; ty: number };
  zoom: number;
  toScreen: (ll: LngLat) => { x: number; y: number };
  dark: boolean;
  hover: { f: BoundaryFeature; level: "state" | "district" } | null;
  focusState: number | null;
  picked: BoundaryFeature | null;
  textProps: Record<string, unknown>;
}) {
  const fade = zoom < 11 ? 1 : Math.max(0, 1 - (zoom - 11) / (BOUNDARY_MAX_ZOOM - 11));
  const stateFade = zoom < 12 ? 1 : Math.max(0.35, 1 - (zoom - 12) / 3);
  const stateInk = dark ? "#FFFFFF" : "#0F3D3E";
  const districtInk = dark ? "#FDE68A" : "#B45309";
  const tf = `translate(${world.tx} ${world.ty}) scale(${world.k})`;
  const nationalView = zoom < DISTRICT_ZOOM;
  const span = (f: BoundaryFeature) => {
    const a = toScreen([f.b[0], f.b[3]]), c = toScreen([f.b[2], f.b[1]]);
    return { w: c.x - a.x, h: c.y - a.y };
  };
  return (
    <g>
      <g transform={tf}>
        {/* explored state: soft veil over the others at the national view */}
        {focusState != null && zoom < 9 &&
          states
            .filter((f) => f.s !== focusState)
            .map((f) => <path key={`veil-${f.s}`} d={worldPath(f)} fill={dark ? "rgba(2,6,23,0.28)" : "rgba(15,23,42,0.07)"} fillRule="evenodd" />)}
        {districts.map((f) => (
          <path
            key={`d-${f.s}-${f.c ?? f.n}`}
            d={worldPath(f)}
            fill="none"
            stroke={districtInk}
            strokeOpacity={0.7 * fade}
            strokeWidth={zoom < 8 ? 0.7 : 1}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {showStates &&
          states.map((f) => (
            <path
              key={`s-${f.s}`}
              d={worldPath(f)}
              fill="none"
              stroke={stateInk}
              strokeOpacity={(dark ? 0.85 : 0.7) * stateFade}
              strokeWidth={f.s === focusState ? 2.4 : nationalView ? 1.1 : 1.8}
              strokeLinejoin="round"
              fillRule="evenodd"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        {picked && picked.p.length > 0 && fade > 0 && (
          <path d={worldPath(picked)} fill={dark ? "rgba(253,230,138,0.14)" : "rgba(245,158,11,0.12)"} stroke={districtInk} strokeWidth={2.4} fillRule="evenodd" vectorEffect="non-scaling-stroke" />
        )}
        {hover && (
          <path
            d={worldPath(hover.f)}
            fill={hover.level === "state" ? (dark ? "rgba(255,255,255,0.16)" : "rgba(15,61,62,0.10)") : dark ? "rgba(253,230,138,0.16)" : "rgba(245,158,11,0.13)"}
            stroke={hover.level === "state" ? stateInk : districtInk}
            strokeWidth={2}
            fillRule="evenodd"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </g>

      {/* labels (screen space) */}
      {showStates &&
        nationalView &&
        states.map((f) => {
          const { w } = span(f);
          if (w < 26) return null;
          const p = toScreen(f.l);
          const full = w > 110 || (w > 70 && f.n.length < 12);
          return (
            <text
              key={`sl-${f.s}`}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={full ? (zoom < 5 ? 10.5 : 12) : 10}
              fontWeight={800}
              letterSpacing={full ? 0.4 : 0.8}
              fill={stateInk}
              fillOpacity={0.9}
              {...textProps}
              strokeWidth={3}
              className="font-display uppercase"
            >
              {full ? f.n.replace(/^The /, "").replace("Dadra and Nagar Haveli and Daman and Diu", "DNH & DD") : STATE_ABBR[f.s] ?? f.n.slice(0, 2)}
            </text>
          );
        })}
      {zoom >= 6.8 &&
        zoom < 11.5 &&
        districts.map((f) => {
          const { w, h } = span(f);
          if (w < 54 || h < 22) return null;
          const p = toScreen(f.l);
          return (
            <text key={`dl-${f.s}-${f.c ?? f.n}`} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={zoom < 8 ? 10 : 11.5} fontWeight={700} fill={dark ? "#FEF3C7" : "#92400E"} fillOpacity={fade} {...textProps} strokeWidth={3}>
              {f.n}
            </text>
          );
        })}
    </g>
  );
}

function BoundaryTooltip({ hit, width }: { hit: { f: BoundaryFeature; state: BoundaryFeature; level: "state" | "district"; x: number; y: number }; width: number }) {
  const { t } = useI18n();
  const { rules } = useStateRules(hit.state.s);
  const terms = React.useMemo(() => terminologyFor(rules), [rules]);
  const left = hit.x + 250 > width ? hit.x - 240 : hit.x + 16;
  return (
    <div className="pointer-events-none absolute z-30 w-[14.5rem] rounded-xl border border-white/70 bg-white/95 p-3 shadow-glass backdrop-blur" style={{ left, top: hit.y + 14 }} role="tooltip">
      {hit.level === "district" ? (
        <>
          <p className="eyebrow text-[10px]">{t("map.jur.district")}</p>
          <p className="truncate font-display text-sm font-bold text-brand-900">{hit.f.n}</p>
          <p className="truncate text-xs text-slate-500">{hit.state.n}</p>
        </>
      ) : (
        <>
          <p className="eyebrow text-[10px]">{hit.state.ut ? t("map.kind.ut") : t("map.kind.state")}</p>
          <p className="truncate font-display text-sm font-bold text-brand-900">{hit.state.n}</p>
        </>
      )}
      <dl className="mt-2 border-t border-slate-100 pt-1.5 text-xs">
        <dt className="text-slate-500">{t("map.jur.record")}</dt>
        <dd className="font-semibold text-brand-800">{terms.recordOfRights.en}</dd>
      </dl>
      {hit.level === "state" && <p className="mt-1.5 text-[11px] font-semibold text-amber-700">{t("map.tip.explore")}</p>}
    </div>
  );
}
