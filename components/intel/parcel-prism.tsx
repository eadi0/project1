import type { Verdict } from "@/lib/types/domain";

const TONE: Record<Verdict, { top: string; side: string; stroke: string }> = {
  CLEAR: { top: "#D1FAE5", side: "#6EE7B7", stroke: "#047857" },
  NEEDS_ACTION: { top: "#FEF3C7", side: "#FCD34D", stroke: "#B45309" },
  RED_FLAG: { top: "#FEE2E2", side: "#FCA5A5", stroke: "#B91C1C" },
};

/** Mini extruded parcel (isometric) for cards. `outline` is in local metres. */
export function ParcelPrism({ outline, verdict, size = 88 }: { outline: Array<[number, number]>; verdict: Verdict; size?: number }) {
  const yaw = (-35 * Math.PI) / 180, pitch = (38 * Math.PI) / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const ext = Math.max(...outline.map(([x, y]) => Math.hypot(x, y))) || 1;
  const k = (size * 0.36) / ext;
  const hgt = size * 0.13;
  const pr = (x: number, y: number, z: number) => {
    const xr = x * cy - y * sy, yr = x * sy + y * cy;
    return [size / 2 + xr * k, size / 2 + 6 - yr * sp * k - z * cp] as const;
  };
  const base = outline.map(([x, y]) => pr(x, y, 0));
  const top = outline.map(([x, y]) => pr(x, y, hgt));
  const d = (pts: ReadonlyArray<readonly [number, number]>) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("") + "Z";
  const t = TONE[verdict];
  // Side walls, far ones first.
  const walls = outline
    .map((_, i) => {
      const j = (i + 1) % outline.length;
      const depth = (outline[i][0] + outline[j][0]) * sy + (outline[i][1] + outline[j][1]) * cy;
      return { d: d([base[i], base[j], top[j], top[i]]), depth };
    })
    .sort((a, b) => b.depth - a.depth);
  const ground = [-1, 1].flatMap((a) => [-1, 1].map((b) => pr(a * ext * 1.25, b * ext * 1.25, 0)));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden className="shrink-0">
      <path d={d([ground[0], ground[1], ground[3], ground[2]])} fill="#F1F5F4" stroke="#E2E8F0" />
      <path d={d(base)} fill="#0F172A" fillOpacity={0.08} transform="translate(2 3)" />
      {walls.map((w, i) => (
        <path key={i} d={w.d} fill={t.side} fillOpacity={0.75} stroke={t.stroke} strokeWidth={0.8} strokeLinejoin="round" />
      ))}
      <path d={d(top)} fill={t.top} stroke={t.stroke} strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}
