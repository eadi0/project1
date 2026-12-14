"use client";

import * as React from "react";
import { Droplets, Info, Route, TrendingDown, TrendingUp } from "lucide-react";
import { Term } from "@/components/glossary/term";
import { RiskChip } from "./risk-chip";
import { HAZARD_VERDICT } from "@/lib/intel/plot-intel";
import type { HazardOverlay, LandRecord, PlotIntel } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatNumber } from "@/lib/utils";

const R = 170;
const C = 200;
const DMAX = 3500;
/** Square-root scale keeps both a 30 m drain and a 3 km road on one radar. */
const rOf = (d: number) => R * Math.sqrt(Math.max(0, Math.min(d, DMAX)) / DMAX);
const RINGS = [100, 500, 1000, 2000, 3500];

const FEATURE: Record<HazardOverlay["id"], { stroke: string; band: string; icon: typeof Route; width: number }> = {
  RING_ROAD: { stroke: "#7C3AED", band: "#7C3AED", icon: Route, width: 4 },
  FLOOD: { stroke: "#0284C7", band: "#0EA5E9", icon: Droplets, width: 3 },
  RESERVATION: { stroke: "#B45309", band: "#F59E0B", icon: Info, width: 3 },
};

export function HazardRadarPanel({ record, intel }: { record: LandRecord; intel: PlotIntel }) {
  const { t, L } = useI18n();
  const [on, setOn] = React.useState<Record<string, boolean>>(() => Object.fromEntries(intel.hazards.map((h) => [h.id, true])));
  const [showScore, setShowScore] = React.useState(true);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="rounded-2xl border border-slate-200/80 bg-brand-900 p-4 text-white shadow-sm">
        <div className="flex flex-wrap gap-2">
          {intel.hazards.map((h) => {
            const F = FEATURE[h.id];
            return (
              <button
                key={h.id}
                type="button"
                aria-pressed={on[h.id]}
                onClick={() => setOn((o) => ({ ...o, [h.id]: !o[h.id] }))}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition",
                  on[h.id] ? "border-white/30 bg-white/15 text-white" : "border-white/10 text-white/40",
                )}
              >
                <F.icon className="size-3.5" style={{ color: on[h.id] ? F.band : undefined }} />
                {h.id === "RING_ROAD" ? t("hazard.ringRoad") : h.id === "FLOOD" ? t("hazard.flood") : L(h.name)}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={showScore}
            onClick={() => setShowScore((s) => !s)}
            className={cn(
              "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition",
              showScore ? "border-white/30 bg-white/15 text-white" : "border-white/10 text-white/40",
            )}
          >
            <TrendingUp className="size-3.5 text-emerald-300" /> {t("hazard.appreciation")}
          </button>
        </div>

        <svg viewBox="0 0 400 400" className="mx-auto mt-3 w-full max-w-[440px]" role="img" aria-label={`Hazard radar around ${record.village} ${record.surveyNo}`}>
          <defs>
            <radialGradient id="radar-bg">
              <stop offset="0%" stopColor="#1F6B66" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#071F20" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0" />
              <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.35" />
            </linearGradient>
            <clipPath id="radar-clip">
              <circle cx={C} cy={C} r={R} />
            </clipPath>
          </defs>
          <circle cx={C} cy={C} r={R} fill="url(#radar-bg)" />
          {RINGS.map((d) => (
            <g key={d}>
              <circle cx={C} cy={C} r={rOf(d)} fill="none" stroke="rgba(166,208,204,0.25)" strokeDasharray={d === DMAX ? undefined : "2 4"} />
              <text x={C + 4} y={C - rOf(d) + 11} fontSize={9} fill="rgba(210,232,230,0.7)" className="num">
                {d >= 1000 ? `${d / 1000} km` : `${d} m`}
              </text>
            </g>
          ))}
          <line x1={C} y1={C - R} x2={C} y2={C + R} stroke="rgba(166,208,204,0.15)" />
          <line x1={C - R} y1={C} x2={C + R} y2={C} stroke="rgba(166,208,204,0.15)" />
          <text x={C} y={C - R - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill="#A6D0CC">
            N
          </text>

          <g clipPath="url(#radar-clip)">
            <g className="origin-center motion-safe:animate-[spin_6s_linear_infinite]" style={{ transformOrigin: `${C}px ${C}px` }}>
              <path d={`M${C},${C} L${C + R},${C} A${R},${R} 0 0,0 ${C + R * Math.cos(-0.6)},${C + R * Math.sin(-0.6)} Z`} fill="url(#sweep)" />
            </g>
            {intel.hazards.map((h) => {
              if (!on[h.id]) return null;
              const F = FEATURE[h.id];
              const th = (h.bearingDeg * Math.PI) / 180;
              const dir = { x: Math.sin(th), y: -Math.cos(th) };
              const perp = { x: -dir.y, y: dir.x };
              const r = rOf(h.distanceM);
              const rIn = rOf(Math.max(0, h.distanceM - h.bufferM));
              const rOut = rOf(h.distanceM + h.bufferM);
              const L2 = R * 1.2;
              const pt = (rr: number, s: number) => `${C + dir.x * rr + perp.x * s},${C + dir.y * rr + perp.y * s}`;
              const wave =
                h.id === "FLOOD"
                  ? Array.from({ length: 25 }, (_, i) => {
                      const s = -L2 + (i * 2 * L2) / 24;
                      const rr = r + Math.sin(i * 1.3) * 4;
                      return `${i ? "L" : "M"}${pt(rr, s)}`;
                    }).join("")
                  : `M${pt(r, -L2)} L${pt(r, L2)}`;
              return (
                <g key={h.id}>
                  <polygon points={`${pt(rIn, -L2)} ${pt(rIn, L2)} ${pt(rOut, L2)} ${pt(rOut, -L2)}`} fill={F.band} fillOpacity={0.18} />
                  <path d={wave} fill="none" stroke={F.stroke} strokeWidth={F.width} strokeLinecap="round" strokeDasharray={h.id === "RING_ROAD" ? "10 6" : undefined} />
                </g>
              );
            })}
          </g>

          {/* the plot */}
          <circle cx={C} cy={C} r={10} fill="#047857" fillOpacity={0.25} className="motion-safe:animate-pulse" />
          <rect x={C - 5} y={C - 5} width={10} height={10} rx={2} fill="#34D399" stroke="#ECFDF5" strokeWidth={1.5} />

          {showScore && (
            <g transform={`translate(${C + R - 52}, ${C + R - 30})`}>
              <circle r={32} fill="#0B2E2F" stroke="rgba(166,208,204,0.3)" />
              <circle
                r={27}
                fill="none"
                stroke="#34D399"
                strokeWidth={5}
                strokeDasharray={`${(intel.appreciation.score / 100) * 2 * Math.PI * 27} ${2 * Math.PI * 27}`}
                transform="rotate(-90)"
                strokeLinecap="round"
              />
              <text y={5} textAnchor="middle" fontSize={16} fontWeight={700} fill="#ECFDF5" className="num">
                {intel.appreciation.score}
              </text>
            </g>
          )}
        </svg>
        <p className="mt-2 text-center text-[11px] text-brand-200">Square-root distance scale · bands show statutory / planning buffers</p>
      </div>

      <div className="space-y-3">
        {intel.hazards.map((h) => {
          const F = FEATURE[h.id];
          return (
            <div key={h.id} className="rounded-2xl border border-slate-200/80 bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="flex min-w-0 items-center gap-2 font-semibold text-brand-900">
                  <F.icon className="size-4 shrink-0" style={{ color: F.stroke }} /> <span className="truncate">{L(h.name)}</span>
                </p>
                <RiskChip verdict={HAZARD_VERDICT[h.status]} label={t(`hazard.${h.status}`)} size="sm" pulse={h.status === "AFFECTED"} />
              </div>
              <p className="mt-2 text-sm text-slate-600">
                <span className="num font-semibold text-brand-900">{formatNumber(h.distanceM, 0)} m</span> {t("hazard.distance")} ·{" "}
                <span className="num">{h.bufferM} m</span> {t("hazard.buffer")}
              </p>
              <p className="mt-1 text-sm text-foreground/80">{L(h.note)}</p>
              <p className="mt-1.5 text-[11px] text-muted-foreground">{h.source}</p>
            </div>
          );
        })}

        {showScore && (
          <div className="rounded-2xl border border-slate-200/80 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold text-brand-900">{t("hazard.appreciation")}</p>
              <p className="num text-2xl font-semibold text-brand-900">
                {intel.appreciation.score}
                <span className="text-sm text-muted-foreground">/100</span>
              </p>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="eyebrow text-clear">{t("hazard.drivers")}</p>
                <ul className="mt-1.5 space-y-1 text-sm">
                  {intel.appreciation.drivers.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-clear" /> {L(d)}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow text-flag">{t("hazard.drags")}</p>
                <ul className="mt-1.5 space-y-1 text-sm">
                  {intel.appreciation.drags.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <TrendingDown className="mt-0.5 size-3.5 shrink-0 text-flag" /> {L(d)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Indicative model score from infrastructure, planning and title factors — not investment advice. Flood buffers: <Term id="rajakaluve" /> ·{" "}
              <Term id="flood-lines" />.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
