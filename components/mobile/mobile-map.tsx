"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, Grid3x3, Landmark, Layers, MapPin, Minus, Plus, Search, Waves, Building2, X } from "lucide-react";
import { TileLayer, type TileHealth } from "@/components/map/tile-layer";
import { useMapView } from "@/components/map/use-map-view";
import type { Feature, LandMapData, ParcelProps, Polygon } from "@/lib/geo/datasets";
import { haversineM, ringCentroid, type LngLat } from "@/lib/geo/projection";
import { useSelectedParcel, type ActiveParcelInput } from "@/lib/parcel/context";
import { terminologyFor, useStateRulesFile } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

type Layer = "grid" | "flood" | "rera";
type Tone = "clear" | "pending" | "risk" | "unknown";

const TONE: Record<Tone, { fill: string; soft: string; ink: string; key: DictKey }> = {
  clear: { fill: "#0F5132", soft: "#DCFCE7", ink: "#0F5132", key: "m.risk.low" },
  pending: { fill: "#D97706", soft: "#FEF3C7", ink: "#92400E", key: "m.risk.med" },
  risk: { fill: "#DC2626", soft: "#FEE2E2", ink: "#B91C1C", key: "m.risk.high" },
  unknown: { fill: "#64748B", soft: "#F1F5F9", ink: "#334155", key: "m.risk.unknown" },
};
const toneOf = (s: ParcelProps["status"]): Tone => (s === "CLEAR" ? "clear" : s === "NEEDS_ACTION" ? "pending" : s === "RED_FLAG" ? "risk" : "unknown");

/** Rule-pack states whose record parcels carry no LGD block. */
const PACK_LGD: Record<string, number> = { MH: 27, KA: 29 };

interface Plot {
  id: string;
  center: LngLat;
  props: ParcelProps;
  ring: LngLat[];
}

export function MobileMap({ data, initialLayer }: { data: LandMapData; initialLayer?: Layer }) {
  const { t, L } = useI18n();
  const { parcel, ready, setParcel } = useSelectedParcel();
  const rulesFile = useStateRulesFile();

  const plots = React.useMemo<Plot[]>(
    () =>
      data.parcels.features
        .filter((f) => f.properties.kind === "record")
        .map((f) => ({ id: f.id, props: f.properties, ring: f.geometry.coordinates[0], center: ringCentroid(f.geometry.coordinates[0]) })),
    [data],
  );
  const grid = React.useMemo(() => data.parcels.features.filter((f) => f.properties.kind === "grid"), [data]);
  const pune = data.regions.find((r) => r.id === "PUNE") ?? data.regions[0];

  const { view, size, setSize, toScreen, toLngLat, panBy, zoomAround, flyTo, setView } = useMapView({ center: pune?.center ?? [73.86, 18.52], zoom: 11 });
  const boxRef = React.useRef<HTMLDivElement>(null);
  const [health, setHealth] = React.useState<TileHealth>("loading");
  const [layers, setLayers] = React.useState<Record<Layer, boolean>>({ grid: true, flood: initialLayer === "flood", rera: initialLayer === "rera" });
  const [selId, setSelId] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(true);
  const [dropMode, setDropMode] = React.useState(false);
  const [dropped, setDropped] = React.useState<{ at: LngLat; distM: number | null } | null>(null);
  const [query, setQuery] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);

  React.useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    setSize({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, [setSize]);

  // Open on the buyer's active plot when it is on the map; else on the Pune hub's first plot.
  const opened = React.useRef(false);
  React.useEffect(() => {
    if (!ready || opened.current || !size.width) return;
    opened.current = true;
    const mine = parcel?.recordId ? plots.find((p) => p.props.recordId === parcel.recordId) : undefined;
    const start = mine ?? plots.find((p) => p.props.stateCode === "MH") ?? plots[0];
    if (!start) return;
    setSelId(start.id);
    setView({ center: start.center, zoom: 15.5 });
  }, [ready, size.width, parcel, plots, setView]);

  React.useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAround(-e.deltaY * 0.0025, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  const sel = plots.find((p) => p.id === selId) ?? null;

  const select = (p: Plot, fly = true) => {
    setSelId(p.id);
    setOpen(true);
    setDropped(null);
    if (fly) flyTo({ center: p.center, zoom: Math.max(view.zoom, 15.5) }, { offset: { x: 0, y: -90 } });
  };

  /* ── pointer pan, tap-to-drop ── */
  const drag = React.useRef<{ x: number; y: number; sx: number; sy: number; moved: boolean; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button,a,input")) return;
    drag.current = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      panBy(e.clientX - d.x, e.clientY - d.y);
      d.x = e.clientX;
      d.y = e.clientY;
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || !dropMode) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = toLngLat(e.clientX - r.left, e.clientY - r.top);
    let best: { p: Plot; m: number } | null = null;
    for (const p of plots) {
      const m = haversineM(at, p.center);
      if (!best || m < best.m) best = { p, m };
    }
    setDropMode(false);
    if (best && best.m <= 4000) {
      setSelId(best.p.id);
      setDropped({ at, distM: best.m });
    } else {
      setSelId(null);
      setDropped({ at, distM: null });
    }
    setOpen(true);
  };

  /* ── search ── */
  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return data.gazetteer
      .filter((g) => g.label.toLowerCase().includes(q) || g.sub.toLowerCase().includes(q) || g.tokens.some((tok) => tok.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [query, data.gazetteer]);
  const pickResult = (g: (typeof data.gazetteer)[number]) => {
    setQuery(g.label);
    setSearchOpen(false);
    // Record parcels carry recordId; pan-India samples are keyed by their feature id.
    const p = g.kind === "parcel" || g.kind === "village" ? plots.find((x) => x.props.recordId === g.recordId || x.id === g.recordId) : undefined;
    if (p) select(p);
    else flyTo({ center: g.center, zoom: g.zoom });
  };

  /* ── selected plot → state facts ── */
  const lgdState = sel ? sel.props.lgd?.state ?? PACK_LGD[sel.props.stateCode] ?? null : null;
  const rules = rulesFile && lgdState != null ? rulesFile.states.find((s) => s.stateCode === lgdState) ?? null : null;
  const terms = terminologyFor(rules);
  const tone = sel ? TONE[toneOf(sel.props.status)] : TONE.unknown;
  const toParcel = (p: Plot): ActiveParcelInput | null =>
    lgdState == null
      ? null
      : {
          stateCode: lgdState,
          stateName: rules?.stateName ?? p.props.stateCode,
          districtCode: p.props.lgd?.district ?? null,
          districtName: p.props.district,
          subDistrictName: p.props.taluka,
          villageName: p.props.village,
          surveyNumber: p.props.survey,
          recordId: p.props.recordId,
          source: "map",
        };
  const keep = () => {
    if (!sel) return;
    const p = toParcel(sel);
    if (p) setParcel(p);
  };

  const pathOf = (ring: LngLat[]) => ring.map((ll, i) => `${i ? "L" : "M"}${toScreen(ll).x.toFixed(1)} ${toScreen(ll).y.toFixed(1)}`).join(" ") + "Z";
  const inView = (ll: LngLat, pad = 60) => {
    const s = toScreen(ll);
    return s.x > -pad && s.y > -pad && s.x < size.width + pad && s.y < size.height + pad;
  };
  const polyVisible = (f: Feature<Polygon, unknown>) => f.geometry.coordinates[0].some((ll) => inView(ll, 200));

  const LAYERS: { key: Layer; icon: React.ComponentType<{ className?: string }>; label: DictKey }[] = [
    { key: "grid", icon: Grid3x3, label: "m.layer.grid" },
    { key: "flood", icon: Waves, label: "m.layer.flood" },
    { key: "rera", icon: Building2, label: "m.layer.rera" },
  ];

  return (
    <div className="min-h-dvh bg-[#E2E8F0]/60">
      <div className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#D7DEC9] text-[#0F172A]">
        <h1 className="sr-only">{t("m.map.title")}</h1>
        <div
          ref={boxRef}
          className={cn("absolute inset-0 touch-none select-none", dropMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
          onDoubleClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            zoomAround(1, e.clientX - r.left, e.clientY - r.top);
          }}
          role="application"
          aria-label={t("m.map.aria")}
        >
          {health !== "failed" && <TileLayer base="satellite" view={view} width={size.width} height={size.height} onHealth={setHealth} />}
          <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            {layers.grid && view.zoom >= 14 && grid.filter(polyVisible).map((f) => <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={0.9} />)}
            {layers.flood &&
              data.hazardBuffers.features.filter(polyVisible).map((f) => (
                <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill="#38BDF8" fillOpacity={0.22} stroke="#0284C7" strokeWidth={1.2} strokeDasharray="5 3" />
              ))}
            {layers.rera &&
              data.layouts.features.filter(polyVisible).map((f) => (
                <path key={f.id} d={pathOf(f.geometry.coordinates[0])} fill="#6366F1" fillOpacity={0.16} stroke="#4F46E5" strokeWidth={1.5} strokeDasharray="5 3" />
              ))}
            {view.zoom >= 13 &&
              plots.filter((p) => inView(p.center, 300)).map((p) => {
                const c = TONE[toneOf(p.props.status)];
                return <path key={p.id} d={pathOf(p.ring)} fill={c.fill} fillOpacity={p.id === selId ? 0.3 : 0.14} stroke={c.fill} strokeWidth={p.id === selId ? 2.5 : 1.5} />;
              })}
          </svg>
          {plots.filter((p) => inView(p.center)).map((p) => {
            const s = toScreen(p.center);
            const tn = toneOf(p.props.status);
            const on = p.id === selId;
            const sz = on ? 40 : 30;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => select(p, false)}
                aria-pressed={on}
                aria-label={`${p.props.village} ${p.props.survey}: ${t(TONE[tn].key)}`}
                className="absolute flex items-center justify-center rounded-full border-[3px] border-white shadow-[0_6px_14px_-4px_rgba(15,23,42,0.5)] transition-[width,height] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70"
                style={{ left: s.x - sz / 2, top: s.y - sz / 2, width: sz, height: sz, background: TONE[tn].fill, boxShadow: on ? `0 0 0 6px ${TONE[tn].fill}33, 0 6px 14px -4px rgba(15,23,42,0.5)` : undefined }}
              >
                <PinGlyph tone={tn} />
              </button>
            );
          })}
          {dropped && (() => {
            const s = toScreen(dropped.at);
            return <MapPin aria-hidden className="pointer-events-none absolute size-8 -translate-x-1/2 -translate-y-full fill-[#0F172A] text-white" style={{ left: s.x, top: s.y }} />;
          })()}
        </div>

        {/* ── floating search + chips ── */}
        <div className="absolute inset-x-4 top-4 flex flex-col gap-2.5">
          <div className="flex gap-2">
            <Link href="/m" aria-label={t("m.map.back")} className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_8px_20px_-8px_rgba(15,23,42,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/50">
              <ChevronLeft className="size-5" />
            </Link>
            <div className="relative min-w-0 flex-1">
              <label className="flex h-12 items-center gap-2 rounded-2xl bg-white px-3.5 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.35)] focus-within:ring-2 focus-within:ring-[#0F5132]/50">
                <Search className="size-[18px] shrink-0 text-[#0F5132]" />
                <span className="sr-only">{t("m.map.searchLabel")}</span>
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && matches[0]) pickResult(matches[0]);
                    if (e.key === "Escape") setSearchOpen(false);
                  }}
                  placeholder={t("m.map.search")}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500"
                  role="combobox"
                  aria-expanded={searchOpen && matches.length > 0}
                  aria-controls="m-map-results"
                  aria-autocomplete="list"
                />
                {query && (
                  <button type="button" aria-label={t("m.map.clear")} onClick={() => setQuery("")} className="rounded-full p-1 text-slate-500 hover:text-slate-800">
                    <X className="size-4" />
                  </button>
                )}
              </label>
              {searchOpen && matches.length > 0 && (
                <ul id="m-map-results" role="listbox" className="absolute inset-x-0 top-[52px] z-20 overflow-hidden rounded-2xl bg-white py-1 shadow-[0_16px_30px_-12px_rgba(15,23,42,0.45)]">
                  {matches.map((g) => (
                    <li key={g.id} role="option" aria-selected={false}>
                      <button type="button" onClick={() => pickResult(g)} className="flex w-full flex-col items-start px-3.5 py-2 text-left hover:bg-slate-50">
                        <span className="text-sm font-semibold">{g.label}</span>
                        <span className="text-xs text-slate-600">{g.sub}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={dropMode}
              onClick={() => setDropMode((v) => !v)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold shadow-[0_6px_14px_-6px_rgba(15,81,50,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                dropMode ? "bg-white text-[#0F5132] ring-2 ring-[#0F5132]" : "bg-[#0F5132] text-white",
              )}
            >
              <MapPin className="size-[15px]" /> {dropMode ? t("m.map.dropHint") : t("m.map.drop")}
            </button>
            <span className="inline-flex h-9 items-center gap-2.5 rounded-full bg-white/95 px-3 text-[11.5px] font-semibold text-slate-700">
              {(["clear", "pending", "risk"] as const).map((k) => (
                <span key={k} className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{ background: TONE[k].fill }} aria-hidden />
                  {t(`m.map.legend.${k}` as DictKey)}
                </span>
              ))}
            </span>
          </div>
          {health === "failed" && <p className="self-start rounded-lg bg-white/95 px-2.5 py-1 text-[11px] text-slate-700">{t("m.map.noTiles")}</p>}
        </div>

        {/* ── layer chip ── */}
        <div role="group" aria-label={t("m.map.layers")} className="absolute right-4 top-[132px] flex flex-col gap-1 rounded-[18px] bg-white p-1.5 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.4)]">
          <Layers className="mx-auto my-1 size-[18px] text-slate-500" aria-hidden />
          {LAYERS.map((l) => {
            const Icon = l.icon;
            return (
              <button
                key={l.key}
                type="button"
                aria-pressed={layers[l.key]}
                onClick={() => setLayers((s) => ({ ...s, [l.key]: !s[l.key] }))}
                className={cn(
                  "flex w-16 flex-col items-center gap-[3px] rounded-xl px-0.5 py-[7px] text-[9.5px] font-bold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/50",
                  layers[l.key] ? "bg-[#0F5132] text-white" : "text-slate-700 hover:bg-slate-100",
                )}
              >
                <Icon className="size-[18px]" />
                {t(l.label)}
              </button>
            );
          })}
          <span className="mx-1 my-0.5 h-px bg-slate-200" aria-hidden />
          <button type="button" aria-label={t("m.map.zoomIn")} onClick={() => zoomAround(1)} className="flex h-9 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100">
            <Plus className="size-[18px]" />
          </button>
          <button type="button" aria-label={t("m.map.zoomOut")} onClick={() => zoomAround(-1)} className="flex h-9 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100">
            <Minus className="size-[18px]" />
          </button>
        </div>

        {/* ── bottom sheet ── */}
        {(sel || dropped) && (
          <section aria-label={t("m.map.selected")} className="absolute inset-x-0 bottom-0 rounded-t-[26px] bg-white pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-12px_rgba(15,23,42,0.35)]">
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={t("m.map.expand")} className="block h-6 w-full pt-2">
              <span className="mx-auto block h-[5px] w-10 rounded-full bg-slate-300" />
            </button>
            {dropped && (
              <p className="mx-[18px] mb-2 text-xs text-slate-600">
                {dropped.distM == null ? t("m.map.pinNone") : t("m.map.pinNear").replace("{d}", dropped.distM < 1000 ? `${Math.round(dropped.distM)} m` : `${(dropped.distM / 1000).toFixed(1)} km`)}
              </p>
            )}
            {sel && (
              <>
                <div className="flex items-start gap-3 px-[18px]">
                  <div className="min-w-0 flex-1">
                    <p className="num truncate text-[11px] font-bold uppercase tracking-[0.08em] text-slate-600">{sel.props.survey}</p>
                    <h2 className="mt-0.5 font-display text-xl font-extrabold tracking-tight">
                      {sel.props.village}, {sel.props.taluka}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-600">
                      {sel.props.areaSqm >= 10_000 ? `${(sel.props.areaSqm / 10_000).toFixed(2)} ha` : `${Math.round(sel.props.areaSqm).toLocaleString("en-IN")} m²`} · {sel.props.city}
                    </p>
                  </div>
                  <div className="flex w-[84px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-center" style={{ background: tone.soft, color: tone.ink }}>
                    <span className="text-[10px] font-bold uppercase tracking-[0.04em]">{t("m.map.risk")}</span>
                    <span className="font-display text-sm font-extrabold leading-tight">{t(tone.key)}</span>
                  </div>
                </div>
                {(sel.props.headline || sel.props.note) && (
                  <p className="mx-[18px] mt-2.5 rounded-xl px-3 py-2.5 text-[12.5px] leading-snug" style={{ background: tone.soft, color: tone.ink }}>
                    {L(sel.props.headline ?? sel.props.note)}
                  </p>
                )}
                {open && (
                  <>
                    <dl className="mx-[18px] mt-3 grid grid-cols-2 gap-2">
                      {[
                        { k: t("loc.state"), v: rules?.stateName ?? sel.props.stateCode },
                        { k: t("loc.district"), v: sel.props.district },
                        { k: terms.subDivisionUnit.short, v: sel.props.taluka },
                        { k: t("m.map.record"), v: rules ? terms.recordOfRights.short : "…" },
                      ].map((f) => (
                        <div key={f.k} className="min-w-0 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2">
                          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-slate-600">{f.k}</dt>
                          <dd className="mt-0.5 truncate text-[13.5px] font-semibold">{f.v}</dd>
                        </div>
                      ))}
                    </dl>
                    {!sel.props.recordId && <p className="mx-[18px] mt-2 text-[11px] text-slate-600">{t("m.map.sample")}</p>}
                    <div className="flex gap-2.5 px-[18px] pt-3.5">
                      <Link
                        href={lgdState != null ? `/m/rules?state=${lgdState}` : "/m/rules"}
                        onClick={keep}
                        className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-[#0F5132] text-sm font-bold text-[#0F5132] hover:bg-emerald-50"
                      >
                        <Landmark className="size-[17px]" /> {t("m.map.rules")}
                      </Link>
                      <Link
                        href={sel.props.recordId ? `/report/quick?id=${encodeURIComponent(sel.props.recordId)}` : `/map?focus=${encodeURIComponent(sel.id)}`}
                        onClick={keep}
                        className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-[14px] bg-[#0F5132] text-sm font-bold text-white hover:bg-[#0B3D26]"
                      >
                        {t("m.map.report")} <ArrowRight className="size-[17px]" />
                      </Link>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function PinGlyph({ tone }: { tone: Tone }) {
  const d = tone === "clear" ? "m6 12.5 4 4 8-9" : tone === "risk" ? "M7 7l10 10M17 7 7 17" : "M12 7v6M12 17h.01";
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
