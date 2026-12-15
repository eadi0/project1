"use client";

import * as React from "react";
import { Building2, ChevronDown, ChevronLeft, Crosshair, Fingerprint, Globe2, Landmark, LandPlot, Map as MapIcon, MapPin, Search, X } from "lucide-react";
import type { GazetteerEntry } from "@/lib/geo/datasets";
import type { BoundaryFeature } from "@/lib/geo/boundaries";
import { parseLatLng, type LngLat } from "@/lib/geo/projection";
import { locationSource } from "@/lib/locations/client";
import { rankByQuery, subDistrictTerm, type AreaEntry, type VillageEntry } from "@/lib/locations";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

/** A place on the LGD hierarchy (codes are official LGD codes). */
export interface AreaPick {
  level: "state" | "district" | "sub" | "village";
  stateCode: number;
  districtCode?: number;
  subCode?: number;
  villageCode?: number;
  label: string;
}

type Result =
  | { kind: "entry"; entry: GazetteerEntry }
  | { kind: "coords"; ll: LngLat }
  | { kind: "miss"; text: string }
  | { kind: "area"; area: AreaPick; sub: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9/]+/g, " ").trim();
const ICON = { city: Building2, place: MapPin, taluka: Building2, village: MapPin, parcel: LandPlot } as const;
const AREA_ICON = { state: Landmark, district: MapIcon, sub: Building2, village: MapPin } as const;

function searchGazetteer(raw: string, gazetteer: GazetteerEntry[]): Result[] {
  const terms = norm(raw.replace(/\b(gat|survey|sy|s|no|number|khasra|gata|block|rect|killa|sf)\b\.?/gi, " ")).split(" ").filter(Boolean);
  if (!terms.length) return [];
  return gazetteer
    .map((g) => {
      const hay = norm([g.label, g.sub, ...g.tokens].join(" "));
      let score = 0;
      for (const t of terms) {
        if (!hay.includes(t)) return null;
        if (norm(g.label).startsWith(t)) score += 3;
        else if (g.tokens.some((tk) => norm(tk) === t)) score += 4;
        else score += 1;
      }
      score += { parcel: 1.5, village: 1, place: 0.8, taluka: 0.5, city: 1.2 }[g.kind];
      return { g, score };
    })
    .filter((x): x is { g: GazetteerEntry; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ g }) => ({ kind: "entry", entry: g }));
}

/** Context district = the one under the map centre; its sub-districts and villages are searchable. */
export interface SearchContext {
  stateCode: number;
  stateName: string;
  districtCode: number;
  districtName: string;
}

type DistrictRow = { stateCode: number; stateName: string; code: number; name: string };

/** All LGD districts (≈780 names) — loaded once, on first use of the search box. */
function useAllDistricts(states: BoundaryFeature[], enabled: boolean) {
  const [rows, setRows] = React.useState<DistrictRow[]>([]);
  React.useEffect(() => {
    if (!enabled || !states.length || rows.length) return;
    let live = true;
    const src = locationSource();
    Promise.all(states.map((s) => src.districts(s.s).then((list) => list.map(([code, name]) => ({ stateCode: s.s, stateName: s.n, code, name })), () => []))).then(
      (all) => live && setRows(all.flat()),
    );
    return () => {
      live = false;
    };
  }, [enabled, states, rows.length]);
  return rows;
}

/** Sub-districts + villages of the context district (villages only where the build carries them). */
function useContextAreas(ctx: SearchContext | null, enabled: boolean) {
  const [data, setData] = React.useState<{ key: number; subs: AreaEntry[]; villages: { sub: AreaEntry; v: VillageEntry }[] } | null>(null);
  const key = ctx?.districtCode ?? null;
  React.useEffect(() => {
    if (!enabled || key == null || data?.key === key) return;
    let live = true;
    const src = locationSource();
    src.subDistricts(key).then(
      async (subs) => {
        if (!live) return;
        setData({ key, subs, villages: [] });
        const lists = await Promise.all(subs.map((s) => src.villages(s[0]).then((v) => (v ?? []).map((x) => ({ sub: s, v: x })), () => [])));
        if (live) setData({ key, subs, villages: lists.flat() });
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [enabled, key, data?.key]);
  return data && data.key === key ? data : null;
}

export function MapSearch({
  gazetteer,
  states,
  context,
  onPick,
  onCoords,
  onArea,
  onFeatured,
  pinMode,
  onPinMode,
}: {
  gazetteer: GazetteerEntry[];
  states: BoundaryFeature[];
  context: SearchContext | null;
  onPick: (e: GazetteerEntry) => void;
  onCoords: (ll: LngLat) => void;
  /** null = back to the all-India view. */
  onArea: (a: AreaPick | null) => void;
  onFeatured: (id: "PUNE" | "BLR") => void;
  pinMode: boolean;
  onPinMode: () => void;
}) {
  const { t } = useI18n();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [used, setUsed] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const districts = useAllDistricts(states, used);
  const ctxAreas = useContextAreas(context, used && q.trim().length >= 2);
  const listId = "map-search-results";

  const results = React.useMemo<Result[]>(() => {
    const raw = q.trim();
    if (!raw) return [];
    const ll = parseLatLng(raw);
    if (ll) return [{ kind: "coords", ll }];
    const compact = normaliseUlpin(raw);
    if (/^[A-Z]{2}[A-Z0-9]{6,}$/.test(compact) && /\d/.test(compact)) {
      const hit = gazetteer.find((g) => g.kind === "parcel" && g.tokens.some((tk) => tk.toUpperCase() === compact));
      if (hit) return [{ kind: "entry", entry: hit }];
      if (isValidUlpin(compact)) return [{ kind: "miss", text: compact }];
    }
    const out: Result[] = searchGazetteer(raw, gazetteer);
    for (const s of rankByQuery(states, raw, (s) => s.n, 3))
      out.push({ kind: "area", area: { level: "state", stateCode: s.s, label: s.n }, sub: s.ut ? t("map.kind.ut") : t("map.kind.state") });
    for (const d of rankByQuery(districts, raw, (d) => d.name, 5))
      out.push({ kind: "area", area: { level: "district", stateCode: d.stateCode, districtCode: d.code, label: d.name }, sub: `${t("map.kind.district")} · ${d.stateName}` });
    if (ctxAreas && context && raw.length >= 2) {
      const term = subDistrictTerm(context.stateCode);
      for (const s of rankByQuery(ctxAreas.subs, raw, (s) => s[1], 3))
        out.push({ kind: "area", area: { level: "sub", stateCode: context.stateCode, districtCode: context.districtCode, subCode: s[0], label: s[1] }, sub: `${term} · ${context.districtName}, ${context.stateName}` });
      for (const v of rankByQuery(ctxAreas.villages, raw, (x) => x.v[1], 5))
        out.push({
          kind: "area",
          area: { level: "village", stateCode: context.stateCode, districtCode: context.districtCode, subCode: v.sub[0], villageCode: v.v[0], label: v.v[1] },
          sub: `${t("map.kind.village")} · ${v.sub[1]}, ${context.districtName}`,
        });
    }
    // An exact State / District name beats sample parcels that merely mention it.
    const exact = (r: Result) => r.kind === "area" && r.area.label.toLowerCase() === raw.toLowerCase();
    return [...out.filter(exact), ...out.filter((r) => !exact(r))].slice(0, 14);
  }, [q, gazetteer, states, districts, ctxAreas, context, t]);

  const choose = (r: Result | undefined) => {
    if (!r || r.kind === "miss") return;
    if (r.kind === "coords") onCoords(r.ll);
    else if (r.kind === "area") {
      onArea(r.area);
      setQ(r.area.label);
    } else {
      onPick(r.entry);
      setQ(r.entry.label);
    }
    setOpen(false);
  };

  return (
    <div className="relative w-[min(26rem,calc(100vw-1.5rem))]" data-search-root>
      <div className="relative rounded-xl border border-white/60 bg-white/90 shadow-glass backdrop-blur-md">
        <div className="flex items-center gap-2 px-3">
          <Search className="size-4 shrink-0 text-brand-500" />
          <input
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && results[active] ? `msr-${active}` : undefined}
            aria-label={t("map.search.label")}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setUsed(true);
              setActive(0);
            }}
            onFocus={() => {
              setOpen(true);
              setUsed(true);
            }}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(results[Math.min(active, results.length - 1)]);
              } else if (e.key === "Escape") setOpen(false);
            }}
            placeholder={t("map.search.placeholder")}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} className="rounded-md p-1 text-slate-400 hover:text-slate-700" aria-label={t("map.measure.clear")}>
              <X className="size-4" />
            </button>
          )}
        </div>
        {open && q.trim() && (
          <ul id={listId} role="listbox" className="max-h-[50vh] overflow-y-auto border-t border-slate-200/70 py-1">
            {results.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">{t("map.search.noResults")}</li>}
            {results.map((r, i) => {
              const on = i === active;
              const row = (key: string, icon: React.ReactNode, title: React.ReactNode, sub: React.ReactNode) => (
                <li key={key} id={`msr-${i}`} role="option" aria-selected={on} onMouseDown={() => choose(r)} onMouseEnter={() => setActive(i)} className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5", on && "bg-brand-50")}>
                  {icon}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-800">{title}</span>
                    <span className="block truncate text-xs text-slate-500">{sub}</span>
                  </span>
                </li>
              );
              if (r.kind === "coords")
                return row(
                  "coords",
                  <Crosshair className="size-4 shrink-0 text-brand-500" />,
                  <span className="num">
                    {r.ll[1].toFixed(5)}°N, {r.ll[0].toFixed(5)}°E
                  </span>,
                  t("map.search.coords"),
                );
              if (r.kind === "miss")
                return (
                  <li key="miss" id={`msr-${i}`} role="option" aria-selected={false} aria-disabled className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-500">
                    <Fingerprint className="size-4" /> <span className="num">{r.text}</span> — {t("map.search.ulpinMiss")}
                  </li>
                );
              if (r.kind === "area") {
                const Icon = AREA_ICON[r.area.level];
                return row(`a-${r.area.level}-${r.area.villageCode ?? r.area.subCode ?? r.area.districtCode ?? r.area.stateCode}`, <Icon className="size-4 shrink-0 text-amber-600" />, r.area.label, r.sub);
              }
              const Icon = ICON[r.entry.kind];
              return row(
                r.entry.id,
                <Icon className={cn("size-4 shrink-0", r.entry.kind === "parcel" ? "text-brand-600" : "text-slate-400")} />,
                <span className={cn(r.entry.kind === "parcel" && "num")}>{r.entry.label}</span>,
                r.entry.sub,
              );
            })}
          </ul>
        )}
      </div>
      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        <button
          type="button"
          onClick={onPinMode}
          aria-pressed={pinMode}
          aria-label={t("map.pinMode")}
          title={t("map.pinMode")}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-sm ring-1 transition",
            pinMode ? "bg-brand-800 text-white ring-brand-800" : "bg-white/90 text-brand-800 ring-white/70 backdrop-blur hover:bg-white",
          )}
        >
          <Crosshair className={cn("size-3.5", pinMode && "motion-safe:animate-pulse")} /> <span className="sm:hidden">{t("map.pinMode")}</span>
          <span className="hidden sm:inline">{t("map.pinShort")}</span>
        </button>
        <JumpMenu states={states} onArea={onArea} />
        {(["PUNE", "BLR"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onFeatured(id)}
            title={t("map.featured")}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/90 px-3 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-white/70 backdrop-blur hover:bg-white"
          >
            <span className="size-1.5 rounded-full bg-clear" aria-hidden /> {id === "PUNE" ? "Pune" : "Bengaluru"}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * "All States ▾" — jump to any State / UT, then (second step) any of its
 * Districts. The list is the boundary layer itself, so every entry has a shape.
 */
function JumpMenu({ states, onArea }: { states: BoundaryFeature[]; onArea: (a: AreaPick | null) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [state, setState] = React.useState<BoundaryFeature | null>(null);
  const [filter, setFilter] = React.useState("");
  const [districts, setDistricts] = React.useState<AreaEntry[] | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [pos, setPos] = React.useState<{ left: number; top: number } | null>(null);

  React.useLayoutEffect(() => {
    if (!open) return;
    const r = btnRef.current?.getBoundingClientRect();
    const root = btnRef.current?.closest("[data-search-root]")?.getBoundingClientRect();
    if (r && root) setPos({ left: Math.max(0, Math.min(r.left - root.left, root.width - 288)), top: r.bottom - root.top + 6 });
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    return () => document.removeEventListener("pointerdown", away);
  }, [open, state]);

  React.useEffect(() => {
    setDistricts(null);
    if (!state) return;
    let live = true;
    locationSource()
      .districts(state.s)
      .then(
        (d) => live && setDistricts(d),
        () => live && setDistricts([]),
      );
    return () => {
      live = false;
    };
  }, [state]);

  const stateList = React.useMemo(() => {
    const ranked = filter ? rankByQuery(states, filter, (s) => s.n) : states;
    return { st: ranked.filter((s) => !s.ut), ut: ranked.filter((s) => s.ut) };
  }, [states, filter]);
  const districtList = React.useMemo(() => (districts ? (filter ? rankByQuery(districts, filter, (d) => d[1]) : districts) : []), [districts, filter]);

  const pickState = (s: BoundaryFeature) => {
    onArea({ level: "state", stateCode: s.s, label: s.n });
    setState(s);
    setFilter("");
  };
  const item = "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] text-slate-700 hover:bg-brand-50 focus-visible:bg-brand-50 focus-visible:outline-none";

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex h-8 max-w-[12rem] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-sm ring-1 transition",
          open ? "bg-amber-50 text-amber-900 ring-amber-300" : "bg-white/90 text-slate-700 ring-white/70 backdrop-blur hover:bg-white",
        )}
      >
        <Globe2 className="size-3.5 shrink-0 text-amber-600" /> <span className="truncate">{state ? state.n : t("map.jump.all")}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 opacity-60 transition-transform", open && "rotate-180")} />
      </button>
      {open && pos && (
        <div
          ref={ref}
          role="dialog"
          aria-label={t("map.jump.title")}
          className="absolute z-40 w-[18rem] rounded-xl border border-white/70 bg-white/95 p-2 shadow-glass backdrop-blur-md"
          style={{ left: pos.left, top: pos.top }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              btnRef.current?.focus();
            }
          }}
        >
          <div className="flex items-center gap-1.5 px-1 pb-1.5">
            {state ? (
              <button
                type="button"
                onClick={() => {
                  setState(null);
                  setFilter("");
                }}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                aria-label={t("map.jump.back")}
              >
                <ChevronLeft className="size-4" />
              </button>
            ) : (
              <Globe2 className="ml-1 size-4 text-amber-600" />
            )}
            <p className="min-w-0 flex-1 truncate font-display text-[13px] font-bold text-brand-900">{state ? state.n : t("map.jump.title")}</p>
          </div>
          <input
            ref={inputRef}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (state && districtList[0]) {
                onArea({ level: "district", stateCode: state.s, districtCode: districtList[0][0], label: districtList[0][1] });
                setOpen(false);
              } else if (!state) {
                const first = stateList.st[0] ?? stateList.ut[0];
                if (first) pickState(first);
              }
            }}
            placeholder={state ? t("map.jump.filterDistricts") : t("map.jump.filterStates")}
            aria-label={state ? t("map.jump.filterDistricts") : t("map.jump.filterStates")}
            className="mb-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          <div className="max-h-[min(50vh,22rem)] overflow-y-auto pr-0.5">
            {!state ? (
              <>
                {!filter && (
                  <button
                    type="button"
                    className={cn(item, "font-semibold text-brand-800")}
                    onClick={() => {
                      onArea(null);
                      setOpen(false);
                    }}
                  >
                    <Globe2 className="size-3.5 text-brand-500" /> {t("map.jump.allIndia")}
                  </button>
                )}
                {[
                  { k: "st", label: t("map.jump.states"), list: stateList.st },
                  { k: "ut", label: t("map.jump.uts"), list: stateList.ut },
                ].map((g) =>
                  g.list.length ? (
                    <div key={g.k}>
                      <p className="px-2.5 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {g.label} · <span className="num">{g.list.length}</span>
                      </p>
                      {g.list.map((s) => (
                        <button key={s.s} type="button" className={item} onClick={() => pickState(s)}>
                          <span className="min-w-0 flex-1 truncate">{s.n}</span>
                          <ChevronDown className="size-3.5 -rotate-90 text-slate-300" />
                        </button>
                      ))}
                    </div>
                  ) : null,
                )}
              </>
            ) : districts == null ? (
              <p className="px-2.5 py-2 text-xs text-slate-500">…</p>
            ) : (
              <>
                <p className="px-2.5 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t("map.jump.districts")} · <span className="num">{districts.length}</span>
                </p>
                {districtList.map(([c, n]) => (
                  <button
                    key={c}
                    type="button"
                    className={item}
                    onClick={() => {
                      onArea({ level: "district", stateCode: state.s, districtCode: c, label: n });
                      setOpen(false);
                    }}
                  >
                    <MapIcon className="size-3.5 shrink-0 text-amber-600" /> <span className="truncate">{n}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
