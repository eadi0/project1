"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crosshair, Loader2, MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { MAP_REGIONS, type MapRegion } from "./map-regions";

interface ParcelMarker {
  id: string;
  stateCode: string;
  label: string;
  coords: { lat: number; lng: number };
}

const H = 460;

function useProjection(region: MapRegion) {
  return React.useMemo(() => {
    const { minLat, maxLat, minLng, maxLng } = region.bounds;
    const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
    const W = Math.round((H * ((maxLng - minLng) * Math.cos(midLat))) / (maxLat - minLat));
    const toXY = (lat: number, lng: number) => ({ x: ((lng - minLng) / (maxLng - minLng)) * W, y: ((maxLat - lat) / (maxLat - minLat)) * H });
    const toLatLng = (x: number, y: number) => ({ lat: maxLat - (y / H) * (maxLat - minLat), lng: minLng + (x / W) * (maxLng - minLng) });
    const kmPerPx = ((maxLat - minLat) * 111.32) / H;
    return { W, toXY, toLatLng, kmPerPx };
  }, [region]);
}

/** Interactive schematic map: click to drop a pin; snaps to the nearest mapped parcel. */
export function MapPinPicker({ onResult }: { onResult: (r: LookupResponse) => void }) {
  const { t, L } = useI18n();
  const [regionId, setRegionId] = React.useState<MapRegion["id"]>("PUNE");
  const region = MAP_REGIONS.find((r) => r.id === regionId)!;
  const { W, toXY, toLatLng, kmPerPx } = useProjection(region);
  const [parcels, setParcels] = React.useState<ParcelMarker[]>([]);
  const [pin, setPin] = React.useState<{ x: number; y: number; lat: number; lng: number } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hit, setHit] = React.useState<LookupResponse | null>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    api<{ parcels: ParcelMarker[] }>("/api/lookup?mode=parcels").then((d) => setParcels(d.parcels)).catch(() => setParcels([]));
  }, []);

  React.useEffect(() => {
    setPin(null);
    setHit(null);
    setError(null);
  }, [regionId]);

  const drop = async (x: number, y: number) => {
    const ll = toLatLng(x, y);
    setPin({ x, y, ...ll });
    setLoading(true);
    setError(null);
    setHit(null);
    try {
      const res = await api<LookupResponse>(`/api/lookup?mode=pin&lat=${ll.lat.toFixed(5)}&lng=${ll.lng.toFixed(5)}`);
      setHit(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    if (pt.x < 0 || pt.x > W || pt.y < 0 || pt.y > H) return;
    void drop(pt.x, pt.y);
  };

  const handleKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    const c = toXY(region.center.lat, region.center.lng);
    void drop(c.x, c.y);
  };

  const line = (pts: Array<[number, number]>) =>
    pts.map(([lat, lng], i) => {
      const p = toXY(lat, lng);
      return `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(" ");

  const regionParcels = parcels.filter((p) => p.stateCode === region.stateCode);
  const scaleKm = 5;
  const scalePx = scaleKm / kmPerPx;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-secondary p-1" role="radiogroup" aria-label="Region">
          {MAP_REGIONS.map((r) => (
            <button
              key={r.id}
              role="radio"
              aria-checked={regionId === r.id}
              type="button"
              onClick={() => setRegionId(r.id)}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium", regionId === r.id ? "bg-card text-brand-700 shadow-sm" : "text-muted-foreground")}
            >
              {r.id === "PUNE" ? "Pune" : "Bengaluru"}
            </button>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Crosshair className="size-3.5" /> {t("home.mapHelp")}
        </p>
      </div>

      <div className="relative overflow-hidden rounded-xl border bg-[#EEF3EE]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-[360px] w-full cursor-crosshair select-none sm:h-[460px]"
          onClick={handleClick}
          onKeyDown={handleKey}
          tabIndex={0}
          role="application"
          aria-label={`${region.label} map. Click to drop a pin; press Enter to drop at the city centre.`}
        >
          <defs>
            <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="#0F3D3E" strokeOpacity="0.06" />
            </pattern>
            <radialGradient id="urban" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#CBD5D1" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#CBD5D1" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} fill="url(#map-grid)" />
          {(() => {
            const c = toXY(region.center.lat, region.center.lng);
            return <circle cx={c.x} cy={c.y} r={H * 0.22} fill="url(#urban)" />;
          })()}
          {region.lakes.map((lk) => {
            const c = toXY(lk.lat, lk.lng);
            const r = (lk.r * 111.32) / kmPerPx;
            return <ellipse key={lk.name} cx={c.x} cy={c.y} rx={r * 1.4} ry={r} fill="#A5CFE0" opacity={0.85} />;
          })}
          {region.rivers.map((rv) => (
            <path key={rv.name} d={line(rv.points)} fill="none" stroke="#8EC1D6" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {region.roads.map((rd) => (
            <g key={rd.name}>
              <path d={line(rd.points)} fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
              <path d={line(rd.points)} fill="none" stroke="#E3B76B" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))}
          {region.places.map((p) => {
            const c = toXY(p.lat, p.lng);
            if (c.x < 0 || c.x > W || c.y < 0 || c.y > H) return null;
            return (
              <text key={p.name} x={c.x + 8} y={c.y - 8} fontSize={11} fill="#3E5554" fontWeight={500} className="pointer-events-none">
                {p.name}
              </text>
            );
          })}
          {regionParcels.map((p) => {
            const c = toXY(p.coords.lat, p.coords.lng);
            const active = hit?.record.id === p.id;
            return (
              <g key={p.id} className="pointer-events-none">
                <circle cx={c.x} cy={c.y} r={(4 / kmPerPx) * 1} fill="#0F3D3E" opacity={0.05} />
                <rect x={c.x - 6} y={c.y - 6} width={12} height={12} rx={2} fill={active ? "#0F3D3E" : "#fff"} stroke="#0F3D3E" strokeWidth={2} />
              </g>
            );
          })}
          {pin && hit && (() => {
            const c = toXY(hit.record.coords.lat, hit.record.coords.lng);
            return <line x1={pin.x} y1={pin.y} x2={c.x} y2={c.y} stroke="#0F3D3E" strokeDasharray="4 3" strokeWidth={1.5} />;
          })()}
          {pin && (
            <g transform={`translate(${pin.x},${pin.y})`} className="animate-pin-drop">
              <path d="M0 0 C-9 -12 -12 -18 -12 -24 A12 12 0 1 1 12 -24 C12 -18 9 -12 0 0Z" fill="#B91C1C" stroke="#fff" strokeWidth={2} />
              <circle cx={0} cy={-24} r={4.5} fill="#fff" />
            </g>
          )}
          <g transform={`translate(16 ${H - 22})`}>
            <rect x={-6} y={-14} width={scalePx + 54} height={26} rx={4} fill="#fff" opacity={0.85} />
            <line x1={0} y1={0} x2={scalePx} y2={0} stroke="#0F3D3E" strokeWidth={2} />
            <line x1={0} y1={-4} x2={0} y2={4} stroke="#0F3D3E" strokeWidth={2} />
            <line x1={scalePx} y1={-4} x2={scalePx} y2={4} stroke="#0F3D3E" strokeWidth={2} />
            <text x={scalePx + 6} y={4} fontSize={11} fill="#0F3D3E">{scaleKm} km</text>
          </g>
        </svg>
        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-md bg-white/90 px-2 py-1 text-[11px] text-muted-foreground shadow-sm">
          <Navigation className="size-3" /> Schematic · not to survey scale
        </div>
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-white/90 px-2 py-1 text-[11px] text-brand-700 shadow-sm">
          <span className="inline-block size-2.5 rounded-sm border-2 border-brand-700 bg-white" /> Mapped parcel
        </div>
      </div>

      <AnimatePresence mode="wait">
        {(loading || error || hit) && (
          <motion.div
            key={loading ? "l" : error ? "e" : hit?.record.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-lg border bg-card p-4"
            aria-live="polite"
          >
            {loading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Resolving pin to the nearest parcel…
              </p>
            )}
            {error && <p className="text-sm text-flag">{error}</p>}
            {hit && !loading && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-brand-700">
                    <MapPin className="size-4" /> {hit.record.village}, {hit.record.taluka} — {L(hit.context.terminology.surveyNumberLabel)}{" "}
                    {hit.record.hissa ? `${hit.record.surveyNo}/${hit.record.hissa}` : hit.record.surveyNo}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Snapped {String((hit as LookupResponse & { distanceKm?: number }).distanceKm ?? 0)} km from your pin · ULPIN {hit.record.ulpin}
                  </p>
                </div>
                <Button onClick={() => onResult(hit)}>{t("home.search")}</Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
