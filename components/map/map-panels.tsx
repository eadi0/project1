"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Crosshair, Layers, Minus, MousePointer2, Pentagon, Plus, Ruler, Undo2, WifiOff, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import type { BaseMap } from "./tile-layer";
import { areaParts, lengthParts, niceScale } from "./format";

export type MapMode = "inspect" | "pin" | "distance" | "area";
export interface Layers {
  states: boolean;
  districts: boolean;
  cadastral: boolean;
  cdp: boolean;
  flood: boolean;
  rera: boolean;
}

export const STATUS_COLOR = { CLEAR: "#059669", NEEDS_ACTION: "#D97706", RED_FLAG: "#DC2626", UNVERIFIED: "#94A3B8" } as const;

const glass = "rounded-xl border border-white/60 bg-white/85 shadow-glass backdrop-blur-md supports-[backdrop-filter]:bg-white/75";

/* ───────────── overlay controls (top-right) ───────────── */

const LAYER_META: { key: keyof Layers; label: DictKey; swatch: React.ReactNode }[] = [
  { key: "states", label: "map.layer.states", swatch: <span className="size-3.5 rounded-[3px] border-2 border-brand-700 bg-brand-200/40" /> },
  { key: "districts", label: "map.layer.districts", swatch: <span className="size-3.5 rounded-[3px] border border-dashed border-amber-600 bg-amber-200/30" /> },
  { key: "cadastral", label: "map.layer.cadastral", swatch: <span className="size-3.5 rounded-[3px] border border-slate-500 bg-[repeating-linear-gradient(90deg,transparent_0_4px,rgba(100,116,139,.5)_4px_5px)]" /> },
  { key: "cdp", label: "map.layer.cdp", swatch: <span className="h-1 w-3.5 rounded-full bg-[repeating-linear-gradient(90deg,#7C3AED_0_4px,transparent_4px_6px)]" /> },
  { key: "flood", label: "map.layer.flood", swatch: <span className="size-3.5 rounded-full border-2 border-sky-500 bg-sky-300/40" /> },
  { key: "rera", label: "map.layer.rera", swatch: <span className="size-3.5 rounded-[3px] border-2 border-dashed border-fuchsia-600" /> },
];

export function OverlayPanel({ layers, onToggle, defaultOpen }: { layers: Layers; onToggle: (k: keyof Layers) => void; defaultOpen: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(defaultOpen);
  React.useEffect(() => setOpen(defaultOpen), [defaultOpen]);
  return (
    <div className={cn(glass, "w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-sm font-bold text-brand-800 hover:bg-white/60"
      >
        <Layers className="size-4 text-brand-500" />
        <span className="font-display">{t("map.overlays")}</span>
        <span className="ml-auto rounded-full bg-brand-50 px-1.5 text-[11px] font-semibold text-brand-600 num">{Object.values(layers).filter(Boolean).length}/{LAYER_META.length}</span>
        <ChevronDown className={cn("size-4 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <ul className="space-y-0.5 border-t border-slate-200/70 px-1.5 py-1.5">
              {LAYER_META.map((l) => (
                <li key={l.key}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-100/70">
                    <span className="flex w-4 justify-center">{l.swatch}</span>
                    <span className="min-w-0 flex-1 leading-snug">{t(l.label)}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={layers[l.key]}
                      aria-label={t(l.label)}
                      onClick={() => onToggle(l.key)}
                      className={cn(
                        "relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1",
                        layers[l.key] ? "bg-brand-700" : "bg-slate-300",
                      )}
                    >
                      <span className={cn("absolute left-0 top-0.5 size-4 rounded-full bg-white shadow transition-transform", layers[l.key] ? "translate-x-[18px]" : "translate-x-0.5")} />
                    </button>
                  </label>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-200/70 px-3.5 py-2.5">
              <p className="eyebrow mb-1.5 text-[10px]">{t("map.legend")}</p>
              <ul className="grid gap-1 text-[12px] text-slate-600">
                {(Object.keys(STATUS_COLOR) as Array<keyof typeof STATUS_COLOR>).map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="h-2.5 w-4 rounded-[3px] border-2" style={{ borderColor: STATUS_COLOR[s], background: `${STATUS_COLOR[s]}26` }} />
                    {t(`map.status.${s}` as DictKey)}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] leading-snug text-slate-500">{t("map.indicative")}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────── base-layer switcher (bottom-left) ───────────── */

const THUMB: Record<BaseMap, string> = {
  satellite: "bg-[radial-gradient(circle_at_30%_30%,#6b7f4a,transparent_45%),radial-gradient(circle_at_75%_70%,#8a7a52,transparent_40%),linear-gradient(135deg,#3d4f2c,#55663a)]",
  terrain: "bg-[repeating-radial-gradient(circle_at_60%_55%,#efe9d8_0_5px,#cdbf98_5px_6px),linear-gradient(#efe9d8,#efe9d8)]",
  street: "bg-[linear-gradient(90deg,transparent_45%,#fff_45%_55%,transparent_55%),linear-gradient(0deg,transparent_60%,#fff_60%_68%,transparent_68%),linear-gradient(#e8e4da,#e8e4da)]",
};

export function BaseSwitcher({ base, onChange, offline }: { base: BaseMap; onChange: (b: BaseMap) => void; offline: boolean }) {
  const { t } = useI18n();
  const items: { key: BaseMap; label: DictKey }[] = [
    { key: "satellite", label: "map.base.satellite" },
    { key: "terrain", label: "map.base.terrain" },
    { key: "street", label: "map.base.street" },
  ];
  return (
    <div className="flex flex-col items-start gap-2">
      {offline && (
        <span className={cn(glass, "inline-flex max-w-[17rem] items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-slate-600")}>
          <WifiOff className="size-3.5 shrink-0 text-amber-600" /> {t("map.base.offline")}
        </span>
      )}
      <div role="radiogroup" aria-label={t("map.base")} className={cn(glass, "flex gap-1 p-1")}>
        {items.map((it) => {
          const on = base === it.key;
          return (
            <button
              key={it.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(it.key)}
              className={cn(
                "group flex w-[4.6rem] flex-col items-center gap-1 rounded-lg p-1 text-[10.5px] font-semibold leading-tight transition sm:w-[5.2rem]",
                on ? "bg-brand-800 text-white" : "text-slate-600 hover:bg-white",
              )}
            >
              <span className={cn("h-9 w-full rounded-md ring-1 ring-inset", THUMB[it.key], on ? "ring-white/40" : "ring-black/10")} />
              <span className="line-clamp-1 w-full text-center">{t(it.label)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── toolbar (right edge) ───────────── */

export function MapToolbar({
  mode,
  onMode,
  onZoom,
}: {
  mode: MapMode;
  onMode: (m: MapMode) => void;
  onZoom: (d: number) => void;
}) {
  const { t } = useI18n();
  const tools: { m: MapMode; icon: React.ComponentType<{ className?: string }>; label: DictKey }[] = [
    { m: "inspect", icon: MousePointer2, label: "map.tool.inspect" },
    { m: "pin", icon: Crosshair, label: "map.pinMode" },
    { m: "distance", icon: Ruler, label: "map.tool.distance" },
    { m: "area", icon: Pentagon, label: "map.tool.area" },
  ];
  const btn = "flex size-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
  return (
    <div className="flex flex-col gap-2">
      <div role="toolbar" aria-orientation="vertical" aria-label="Map tools" className={cn(glass, "flex flex-col p-1")}>
        {tools.map(({ m, icon: Icon, label }) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            title={t(label)}
            aria-label={t(label)}
            onClick={() => onMode(mode === m && m !== "inspect" ? "inspect" : m)}
            className={cn(btn, mode === m && "bg-brand-800 text-white hover:bg-brand-700")}
          >
            <Icon className="size-[18px]" />
          </button>
        ))}
      </div>
      <div className={cn(glass, "flex flex-col p-1")}>
        <button type="button" className={btn} onClick={() => onZoom(1)} aria-label={t("map.tool.zoomIn")} title={t("map.tool.zoomIn")}>
          <Plus className="size-[18px]" />
        </button>
        <span className="mx-2 h-px bg-slate-200" />
        <button type="button" className={btn} onClick={() => onZoom(-1)} aria-label={t("map.tool.zoomOut")} title={t("map.tool.zoomOut")}>
          <Minus className="size-[18px]" />
        </button>
      </div>
    </div>
  );
}

/* ───────────── live measurement readout ───────────── */

export function MeasurePanel({
  mode,
  lengthM,
  segmentM,
  areaSqm,
  points,
  done,
  onUndo,
  onClear,
  onDone,
  onClose,
}: {
  mode: "distance" | "area";
  lengthM: number;
  segmentM: number | null;
  areaSqm: number;
  points: number;
  done: boolean;
  onUndo: () => void;
  onClear: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const len = lengthParts(lengthM);
  const a = areaParts(areaSqm);
  return (
    <div className={cn(glass, "w-[min(22rem,calc(100vw-1.5rem))] p-3.5")} role="status" aria-live="polite">
      <div className="flex items-center gap-2">
        {mode === "distance" ? <Ruler className="size-4 text-brand-500" /> : <Pentagon className="size-4 text-brand-500" />}
        <p className="font-display text-sm font-bold text-brand-800">{mode === "distance" ? t("map.tool.distance") : t("map.tool.area")}</p>
        <button type="button" onClick={onClose} className="ml-auto rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label={t("map.close")}>
          <X className="size-4" />
        </button>
      </div>
      {points < 2 ? (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{mode === "distance" ? t("map.measure.hintDist") : t("map.measure.hintArea")}</p>
      ) : mode === "distance" ? (
        <div className="mt-2">
          <p className="num text-2xl font-bold text-brand-900">{len.primary}</p>
          <p className="num text-xs text-slate-500">
            {len.secondary}
            {segmentM != null && !done && <> · last leg {lengthParts(segmentM).primary}</>}
          </p>
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {[
            ["Sq. Ft.", a.sqft],
            ["Sq. M.", a.sqm],
            ["Guntha", a.guntha],
            ["Acres", a.acres],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-slate-50 px-2.5 py-1.5 ring-1 ring-inset ring-slate-200/70">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{k}</p>
              <p className="num text-base font-bold text-brand-900">{points >= 3 ? v : "—"}</p>
            </div>
          ))}
          <p className="col-span-2 num text-[11px] text-slate-500">
            {t("map.measure.perimeter")}: {len.primary} · {len.secondary}
          </p>
        </div>
      )}
      <div className="mt-3 flex gap-1.5">
        <button type="button" onClick={onUndo} disabled={!points} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40">
          <Undo2 className="size-3.5" /> {t("map.measure.undo")}
        </button>
        <button type="button" onClick={onClear} disabled={!points} className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40">
          {t("map.measure.clear")}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={done || points < (mode === "area" ? 3 : 2)}
          className="ml-auto inline-flex h-8 items-center rounded-lg bg-brand-800 px-3 text-xs font-semibold text-white disabled:opacity-40"
        >
          {t("map.measure.done")}
        </button>
      </div>
    </div>
  );
}

/* ───────────── scale bar + cursor readout ───────────── */

export function ScaleBar({ mpp, cursor, attribution }: { mpp: number; cursor: [number, number] | null; attribution: string }) {
  const s = niceScale(mpp);
  return (
    <div className="pointer-events-none flex flex-col items-end gap-1 text-[10.5px] text-slate-700">
      <div className="flex items-end gap-2">
        {cursor && (
          <span className="num rounded bg-white/80 px-1.5 py-0.5 shadow-sm backdrop-blur">
            {cursor[1].toFixed(5)}°N, {cursor[0].toFixed(5)}°E
          </span>
        )}
        <span className="rounded bg-white/80 px-1.5 pb-0.5 pt-1 shadow-sm backdrop-blur">
          <span className="block border-x-2 border-b-2 border-slate-700" style={{ width: Math.round(s.px), height: 5 }} />
          <span className="num block text-center leading-tight">{s.label}</span>
        </span>
      </div>
      <span className="max-w-[60vw] truncate rounded bg-white/70 px-1.5 py-0.5 text-[10px] text-slate-500">{attribution}</span>
    </div>
  );
}
