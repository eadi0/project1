"use client";

import * as React from "react";
import { centroid, type Pt } from "@/lib/intel/geometry";
import { cn } from "@/lib/utils";

/**
 * Dependency-free 3D twin: projects a seeded terrain height-field and the parcel
 * boundaries with a yaw/pitch camera into SVG (painter's algorithm). Renders on the
 * server and in the static build alike, and stays light enough for mobile.
 */

export interface IsoLayers {
  terrain: boolean;
  paper: boolean;
  ground: boolean;
  encroach: boolean;
}

export interface IsoTerrainProps {
  paper: Pt[];
  ground?: Pt[];
  overlap?: Pt[];
  reliefM: number;
  seed: string;
  layers?: Partial<IsoLayers>;
  yaw?: number;
  pitch?: number;
  /** Slowly orbit (disabled for prefers-reduced-motion). */
  autoRotate?: boolean;
  /** Drag to orbit. */
  interactive?: boolean;
  onViewChange?: (v: { yaw: number; pitch: number }) => void;
  showEdgeLengths?: boolean;
  className?: string;
  label: string;
  tone?: "light" | "dark";
}

const W = 640;
const H = 420;
const GRID = 18;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

export function IsoTerrain({
  paper,
  ground,
  overlap,
  reliefM,
  seed,
  layers: layersIn,
  yaw: yawIn = -32,
  pitch: pitchIn = 34,
  autoRotate = false,
  interactive = false,
  onViewChange,
  showEdgeLengths = false,
  className,
  label,
  tone = "light",
}: IsoTerrainProps) {
  const layers: IsoLayers = { terrain: true, paper: true, ground: true, encroach: true, ...layersIn };
  const [view, setView] = React.useState({ yaw: yawIn, pitch: pitchIn });
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const [orbit, setOrbit] = React.useState(0);

  React.useEffect(() => setView({ yaw: yawIn, pitch: pitchIn }), [yawIn, pitchIn]);

  React.useEffect(() => {
    if (!autoRotate) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      if (!drag.current) setOrbit((o) => (o + dt * 0.006) % 360);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRotate]);

  const yaw = view.yaw + orbit;
  const pitch = view.pitch;

  const scene = React.useMemo(() => {
    const c = centroid(paper);
    const local = (p: Pt) => ({ x: p.x - c.x, y: p.y - c.y });
    const P = paper.map(local);
    const G = ground?.map(local);
    const O = overlap?.map(local);
    const extent = Math.max(...P.map((p) => Math.hypot(p.x, p.y))) * 2;
    const half = extent * 0.82;
    const amp = extent * Math.min(0.14, Math.max(0.035, (reliefM / extent) * 6));
    const s1 = hash(seed) * 6.28, s2 = hash(seed + "b") * 6.28, s3 = hash(seed + "c") * 6.28;
    const h = (x: number, y: number) =>
      amp * (0.6 * Math.sin((x / extent) * 3.1 + s1) * Math.cos((y / extent) * 2.4 + s2) + 0.4 * Math.sin(((x + y) / extent) * 4.2 + s3));
    return { P, G, O, extent, half, h };
  }, [paper, ground, overlap, reliefM, seed]);

  const { P, G, O, extent, half, h } = scene;
  const ry = (yaw * Math.PI) / 180;
  const rp = (pitch * Math.PI) / 180;
  const cy = Math.cos(ry), sy = Math.sin(ry), sp = Math.sin(rp), cp = Math.cos(rp);
  // Fit the rotated terrain square's diagonal inside the viewport.
  const scale = Math.min((W * 0.96) / (2.83 * half), (H * 0.9) / (2.83 * half * Math.max(0.55, sp) + 0.3 * half));
  const project = (x: number, y: number, z: number) => {
    const xr = x * cy - y * sy;
    const yr = x * sy + y * cy;
    return { sx: W / 2 + xr * scale, sy: H / 2 + 10 - (yr * sp + z * cp) * scale, depth: yr };
  };
  const drape = (pts: Pt[], lift: number, close = true) => {
    const out: { sx: number; sy: number }[] = [];
    const n = pts.length;
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      for (let k = 0; k < 8; k++) {
        const t = k / 8;
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        out.push(project(x, y, h(x, y) + lift));
      }
    }
    return out;
  };
  const path = (pts: { sx: number; sy: number }[], close = true) =>
    pts.map((p, i) => `${i ? "L" : "M"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join("") + (close ? "Z" : "");

  // Terrain quads (far → near).
  const quads: { d: string; depth: number; shade: number }[] = [];
  if (layers.terrain) {
    const step = (half * 2) / GRID;
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const x0 = -half + i * step, y0 = -half + j * step, x1 = x0 + step, y1 = y0 + step;
        const z00 = h(x0, y0), z10 = h(x1, y0), z11 = h(x1, y1), z01 = h(x0, y1);
        const pts = [project(x0, y0, z00), project(x1, y0, z10), project(x1, y1, z11), project(x0, y1, z01)];
        // Lambert-ish shading from the slope.
        const nx = (z00 - z10 + z01 - z11) / (2 * step), ny = (z00 - z01 + z10 - z11) / (2 * step);
        const shade = Math.max(-1, Math.min(1, (nx * 0.6 + ny * 0.8) * 3));
        quads.push({ d: path(pts), depth: (pts[0].depth + pts[2].depth) / 2, shade });
      }
    quads.sort((a, b) => b.depth - a.depth);
  }

  const lift = extent * 0.004;
  const postH = extent * 0.07;
  const posts = layers.paper
    ? P.map((p) => {
        const z = h(p.x, p.y);
        return { base: project(p.x, p.y, z), top: project(p.x, p.y, z + postH) };
      }).sort((a, b) => b.base.depth - a.base.depth)
    : [];
  const rail = layers.paper ? P.map((p) => project(p.x, p.y, h(p.x, p.y) + postH)) : [];

  const dark = tone === "dark";
  const terrainFill = (s: number) =>
    dark ? `hsl(178 30% ${(16 + s * 6).toFixed(2)}%)` : `hsl(170 22% ${(93 + s * 4).toFixed(2)}%)`;
  const terrainStroke = dark ? "rgba(166,208,204,0.22)" : "rgba(15,61,62,0.10)";
  const north = project(0, half * 0.92, h(0, half * 0.92));
  const northBase = project(0, half * 0.72, h(0, half * 0.72));

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, yaw: view.yaw + orbit, pitch: view.pitch };
    setOrbit(0);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const nv = {
      yaw: drag.current.yaw + (e.clientX - drag.current.x) * 0.5,
      pitch: Math.max(12, Math.min(88, drag.current.pitch - (e.clientY - drag.current.y) * 0.35)),
    };
    setView(nv);
    onViewChange?.(nv);
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={cn("h-auto w-full select-none", interactive && "cursor-grab touch-none active:cursor-grabbing", className)}
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <defs>
        <pattern id={`hatch-${seed}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#B91C1C" strokeWidth="2" strokeOpacity="0.55" />
        </pattern>
      </defs>
      {quads.map((q, i) => (
        <path key={i} d={q.d} fill={terrainFill(q.shade)} stroke={terrainStroke} strokeWidth={0.6} />
      ))}

      {layers.encroach && O && layers.paper && (
        <>
          <path d={path(drape(P, lift))} fill={`url(#hatch-${seed})`} />
          <path d={path(drape(P, lift))} fill="#B91C1C" fillOpacity={0.14} />
          <path d={path(drape(O, lift * 1.5))} fill={dark ? "#0F3D3E" : "#ECFDF5"} fillOpacity={dark ? 0.85 : 0.95} />
        </>
      )}
      {layers.paper && (
        <path d={path(drape(P, lift * 2))} fill="#047857" fillOpacity={layers.encroach && O ? 0.12 : 0.18} stroke="#047857" strokeWidth={2.2} strokeLinejoin="round" />
      )}
      {layers.ground && G && (
        <path d={path(drape(G, lift * 3))} fill="none" stroke="#D97706" strokeWidth={2} strokeDasharray="7 5" strokeLinejoin="round" />
      )}
      {posts.map((p, i) => (
        <g key={i}>
          <line x1={p.base.sx} y1={p.base.sy} x2={p.top.sx} y2={p.top.sy} stroke={dark ? "#A7F3D0" : "#065F46"} strokeWidth={1.6} />
          <circle cx={p.top.sx} cy={p.top.sy} r={2.6} fill={dark ? "#A7F3D0" : "#047857"} />
        </g>
      ))}
      {layers.paper && <path d={path(rail)} fill="none" stroke={dark ? "#A7F3D0" : "#047857"} strokeOpacity={0.45} strokeWidth={1} />}
      {showEdgeLengths &&
        layers.paper &&
        P.map((a, i) => {
          const b = P[(i + 1) % P.length];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const m = project(mx, my, h(mx, my) + postH * 1.25);
          return (
            <text key={i} x={m.sx} y={m.sy} textAnchor="middle" className="num" fontSize={12} fontWeight={600} fill={dark ? "#ECF5F4" : "#0B2E2F"} paintOrder="stroke" stroke={dark ? "#0B2E2F" : "#fff"} strokeWidth={3}>
              {Math.hypot(b.x - a.x, b.y - a.y).toFixed(1)} m
            </text>
          );
        })}
      <g>
        <line x1={northBase.sx} y1={northBase.sy} x2={north.sx} y2={north.sy} stroke={dark ? "#A6D0CC" : "#0F3D3E"} strokeWidth={1.5} />
        <circle cx={north.sx} cy={north.sy} r={9} fill={dark ? "#0B2E2F" : "#fff"} stroke={dark ? "#A6D0CC" : "#0F3D3E"} strokeWidth={1.2} />
        <text x={north.sx} y={north.sy + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={dark ? "#A6D0CC" : "#0F3D3E"}>
          N
        </text>
      </g>
    </svg>
  );
}
