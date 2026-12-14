"use client";

import * as React from "react";
import Link from "next/link";
import { Box, Layers, RotateCcw, ScanLine, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Term } from "@/components/glossary/term";
import { IsoTerrain, type IsoLayers } from "./iso-terrain";
import { RiskChip } from "./risk-chip";
import { boundaryTwin } from "@/lib/intel/plot-intel";
import { edgeFacing, M_TO_FT } from "@/lib/intel/geometry";
import type { LandRecord, PlotIntel } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn, formatNumber } from "@/lib/utils";

const DEFAULT_VIEW = { yaw: -32, pitch: 36 };

export function BoundaryTwinPanel({ record, intel }: { record: LandRecord; intel: PlotIntel }) {
  const { t, L } = useI18n();
  const twin = React.useMemo(() => boundaryTwin(record, intel), [record, intel]);
  const [view, setView] = React.useState(DEFAULT_VIEW);
  const [layers, setLayers] = React.useState<IsoLayers>({ terrain: true, paper: true, ground: true, encroach: true });
  const shortfall = twin.paperAreaSqm - twin.groundAreaSqm;
  const matchVerdict = twin.matchPct >= 97 ? "CLEAR" : twin.matchPct >= 90 ? "NEEDS_ACTION" : "RED_FLAG";
  const toggles: Array<{ k: keyof IsoLayers; label: DictKey; swatch: string }> = [
    { k: "paper", label: "twin.paper", swatch: "bg-emerald-600" },
    { k: "ground", label: "twin.ground", swatch: "border-2 border-dashed border-amber-600 bg-transparent" },
    { k: "encroach", label: "twin.encroach", swatch: "bg-[repeating-linear-gradient(45deg,#B91C1C_0_2px,transparent_2px_5px)]" },
    { k: "terrain", label: "twin.terrain", swatch: "bg-teal-100 ring-1 ring-teal-300" },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50 to-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-4 py-2.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
            <Box className="size-4 text-brand-500" /> {t("ws.twin")}
          </p>
          <div className="flex items-center gap-1" role="group" aria-label="View presets">
            <Button size="sm" variant="ghost" className="h-8" onClick={() => setView(DEFAULT_VIEW)} aria-label={t("twin.reset")}>
              <RotateCcw /> <span className="hidden sm:inline">{t("twin.reset")}</span>
            </Button>
            <Button size="sm" variant={view.pitch > 80 ? "secondary" : "ghost"} className="h-8" onClick={() => setView({ yaw: 0, pitch: 88 })}>
              <Square /> 2D
            </Button>
            <Button size="sm" variant={view.pitch <= 80 ? "secondary" : "ghost"} className="h-8" onClick={() => setView(DEFAULT_VIEW)}>
              <Box /> 3D
            </Button>
          </div>
        </div>
        <IsoTerrain
          paper={twin.paper}
          ground={twin.ground}
          overlap={twin.overlap}
          reliefM={intel.boundary.reliefM}
          seed={record.id}
          layers={layers}
          yaw={view.yaw}
          pitch={view.pitch}
          interactive
          onViewChange={setView}
          showEdgeLengths
          label={`3D boundary twin of ${record.village} ${record.surveyNo}: paper vs ground boundary`}
        />
        <div className="grid gap-3 border-t border-slate-200/70 px-4 py-3 sm:grid-cols-2">
          <Slider label={t("twin.rotate")} min={-180} max={180} value={Math.round(view.yaw)} unit="°" onChange={(yaw) => setView((v) => ({ ...v, yaw }))} />
          <Slider label={t("twin.tilt")} min={12} max={88} value={Math.round(view.pitch)} unit="°" onChange={(pitch) => setView((v) => ({ ...v, pitch }))} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 px-4 py-3">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Layers className="size-3.5" /> {t("twin.layers")}
          </span>
          {toggles.map((tg) => (
            <button
              key={tg.k}
              type="button"
              aria-pressed={layers[tg.k]}
              onClick={() => setLayers((l) => ({ ...l, [tg.k]: !l[tg.k] }))}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition",
                layers[tg.k] ? "border-brand-300 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-slate-400 line-through",
              )}
            >
              <span className={cn("size-3 rounded-sm", tg.swatch)} /> {t(tg.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200/80 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">{t("twin.match")}</p>
            <RiskChip verdict={matchVerdict} label={t(`hazard.${matchVerdict === "CLEAR" ? "CLEAR" : matchVerdict === "NEEDS_ACTION" ? "WATCH" : "AFFECTED"}`)} size="sm" />
          </div>
          <p className="num mt-1 text-4xl font-semibold text-brand-900">{twin.matchPct.toFixed(1)}%</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", matchVerdict === "CLEAR" ? "bg-clear" : matchVerdict === "NEEDS_ACTION" ? "bg-amber-500" : "bg-flag")} style={{ width: `${twin.matchPct}%` }} />
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <Row k={t("twin.paperArea")} v={`${formatNumber(twin.paperAreaSqm, 1)} sq.m`} />
            <Row k={t("twin.groundArea")} v={`${formatNumber(twin.groundAreaSqm, 1)} sq.m`} />
            <Row
              k={t("twin.delta")}
              v={`${shortfall >= 0 ? "" : "+"}${formatNumber(Math.abs(shortfall), 1)} sq.m · ${formatNumber(Math.abs(shortfall) / 0.09290304, 0)} sq ft`}
              accent={Math.abs(shortfall) / twin.paperAreaSqm > 0.02}
            />
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-card p-5 shadow-sm">
          <p className="flex items-center gap-2 font-display text-base font-bold text-brand-900">
            <ScanLine className="size-4 text-brand-500" /> {t("twin.encroach")}
          </p>
          {intel.boundary.encroachments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No edge has moved inward. The {Math.abs(shortfall) < 1 ? "boundaries coincide" : "small variance is within map tolerance"}.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {intel.boundary.encroachments.map((e, i) => (
                <li key={i} className="rounded-xl border border-flag-ring bg-flag-soft p-3 text-sm">
                  <p className="font-semibold text-flag">
                    <span className="num">{(e.depthM * M_TO_FT).toFixed(1)} ft</span> ({e.depthM.toFixed(2)} m) inward on the {edgeFacing(twin.paper, e.edge)} edge
                  </p>
                  <p className="text-foreground/80">{L(e.by)}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {L(intel.boundary.groundSource)} See <Term id="mojani">Mojani</Term> · <Term id="bhu-naksha">Bhu-Naksha</Term>.
          </p>
          <Button asChild variant="outline" className="mt-4 w-full">
            <Link href={`/deal-tracker?record=${record.id}`}>Order DGPS ground survey — ₹3,499</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Slider({ label, min, max, value, unit, onChange }: { label: string; min: number; max: number; value: number; unit: string; onChange: (v: number) => void }) {
  const id = React.useId();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={((((value - min) % (max - min)) + (max - min)) % (max - min)) + min}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 flex-1 cursor-pointer accent-brand-700"
      />
      <span className="num w-11 text-right text-xs text-brand-800">
        {value}
        {unit}
      </span>
    </div>
  );
}

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-dashed border-slate-200 pb-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={cn("num text-right font-medium", accent ? "text-action" : "text-brand-900")}>{v}</dd>
    </div>
  );
}
