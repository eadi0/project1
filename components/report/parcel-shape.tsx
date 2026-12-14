import { distanceKm } from "@/lib/units";

/** Draws the parcel polygon (normalised) with edge lengths in metres. */
export function ParcelShape({ polygon, status }: { polygon: Array<[number, number]>; status: "MATCH" | "PARTIAL" | "MISMATCH" }) {
  const S = 180;
  const pad = 30;
  const lats = polygon.map((p) => p[0]);
  const lngs = polygon.map((p) => p[1]);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const cos = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const spanX = (maxLng - minLng) * cos;
  const spanY = maxLat - minLat;
  const scale = (S - pad * 2) / Math.max(spanX, spanY);
  const pts = polygon.map(([lat, lng]) => ({ x: pad + (lng - minLng) * cos * scale, y: pad + (maxLat - lat) * scale }));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ") + "Z";
  const stroke = status === "MATCH" ? "#047857" : status === "PARTIAL" ? "#B45309" : "#B91C1C";

  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="h-44 w-44" role="img" aria-label="Parcel outline">
      <rect width={S} height={S} rx={10} fill="#F1F5F4" />
      <path d={d} fill={stroke} fillOpacity={0.12} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />
      {status !== "MATCH" && <path d={d} transform={`translate(${S / 2} ${S / 2}) scale(0.9) translate(${-S / 2} ${-S / 2})`} fill="none" stroke="#64748B" strokeDasharray="4 3" strokeWidth={1.2} />}
      {polygon.map((p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        const len = distanceKm({ lat: p[0], lng: p[1] }, { lat: q[0], lng: q[1] }) * 1000;
        const a = pts[i], b = pts[(i + 1) % pts.length];
        return (
          <text key={i} x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} fontSize={9} textAnchor="middle" dy={-3} fill="#334155">
            {len.toFixed(1)} m
          </text>
        );
      })}
      <text x={S - 12} y={18} fontSize={11} fontWeight={700} fill="#0F3D3E" textAnchor="middle">N</text>
      <path d={`M${S - 12} 22 l-4 9 l4 -3 l4 3z`} fill="#0F3D3E" />
    </svg>
  );
}
