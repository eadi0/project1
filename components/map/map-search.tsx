"use client";

import * as React from "react";
import { Building2, Crosshair, Fingerprint, LandPlot, MapPin, Search, X } from "lucide-react";
import type { GazetteerEntry } from "@/lib/geo/datasets";
import { parseLatLng, type LngLat } from "@/lib/geo/projection";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type Result = { kind: "entry"; entry: GazetteerEntry } | { kind: "coords"; ll: LngLat } | { kind: "miss"; text: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9/]+/g, " ").trim();
const ICON = { city: Building2, place: MapPin, taluka: Building2, village: MapPin, parcel: LandPlot } as const;

function search(q: string, gazetteer: GazetteerEntry[]): Result[] {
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
  const terms = norm(raw.replace(/\b(gat|survey|sy|s|no|number)\b\.?/gi, " ")).split(" ").filter(Boolean);
  if (!terms.length) return [];
  const scored = gazetteer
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
    .slice(0, 7);
  return scored.map(({ g }) => ({ kind: "entry", entry: g }));
}

export function MapSearch({
  gazetteer,
  regions,
  onPick,
  onCoords,
  onRegion,
  pinMode,
  onPinMode,
}: {
  gazetteer: GazetteerEntry[];
  regions: { id: "PUNE" | "BLR"; label: string }[];
  onPick: (e: GazetteerEntry) => void;
  onCoords: (ll: LngLat) => void;
  onRegion: (id: "PUNE" | "BLR") => void;
  pinMode: boolean;
  onPinMode: () => void;
}) {
  const { t } = useI18n();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const results = React.useMemo(() => search(q, gazetteer), [q, gazetteer]);
  const listId = "map-search-results";

  const choose = (r: Result | undefined) => {
    if (!r || r.kind === "miss") return;
    if (r.kind === "coords") onCoords(r.ll);
    else {
      onPick(r.entry);
      setQ(r.entry.label);
    }
    setOpen(false);
  };

  return (
    <div className="w-[min(25rem,calc(100vw-1.5rem))]">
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
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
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
                choose(results[active]);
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
              if (r.kind === "coords")
                return (
                  <li key="coords" id={`msr-${i}`} role="option" aria-selected={on} onMouseDown={() => choose(r)} className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5", on && "bg-brand-50")}>
                    <Crosshair className="size-4 text-brand-500" />
                    <span className="min-w-0">
                      <span className="num block text-sm font-semibold text-slate-800">
                        {r.ll[1].toFixed(5)}°N, {r.ll[0].toFixed(5)}°E
                      </span>
                      <span className="block text-xs text-slate-500">{t("map.search.coords")}</span>
                    </span>
                  </li>
                );
              if (r.kind === "miss")
                return (
                  <li key="miss" id={`msr-${i}`} role="option" aria-selected={false} aria-disabled className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-500">
                    <Fingerprint className="size-4" /> <span className="num">{r.text}</span> — {t("map.search.ulpinMiss")}
                  </li>
                );
              const Icon = ICON[r.entry.kind];
              return (
                <li key={r.entry.id} id={`msr-${i}`} role="option" aria-selected={on} onMouseDown={() => choose(r)} onMouseEnter={() => setActive(i)} className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5", on && "bg-brand-50")}>
                  <Icon className={cn("size-4 shrink-0", r.entry.kind === "parcel" ? "text-brand-600" : "text-slate-400")} />
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm font-semibold text-slate-800", r.entry.kind === "parcel" && "num")}>{r.entry.label}</span>
                    <span className="block truncate text-xs text-slate-500">{r.entry.sub}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={onPinMode}
          aria-pressed={pinMode}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-sm ring-1 transition",
            pinMode ? "bg-brand-800 text-white ring-brand-800" : "bg-white/90 text-brand-800 ring-white/70 backdrop-blur hover:bg-white",
          )}
        >
          <Crosshair className={cn("size-3.5", pinMode && "motion-safe:animate-pulse")} /> {t("map.pinMode")}
        </button>
        {regions.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onRegion(r.id)}
            className="inline-flex h-8 shrink-0 items-center rounded-full bg-white/90 px-3 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-white/70 backdrop-blur hover:bg-white"
          >
            {r.id === "PUNE" ? "Pune" : "Bengaluru"}
          </button>
        ))}
      </div>
    </div>
  );
}
