"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Calculator, Check, ClipboardCheck, Copy, Fingerprint, Route, Ruler, ShieldCheck, TriangleAlert, Users, X } from "lucide-react";
import { RiskChip } from "@/components/intel/risk-chip";
import { Term } from "@/components/glossary/term";
import type { Feature, ParcelProps, Polygon, RecordDetail } from "@/lib/geo/datasets";
import { edgeLengths, edgeFacing, M_TO_FT } from "@/lib/intel/geometry";
import { localFrame, type LngLat } from "@/lib/geo/projection";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { areaParts, fmt, lengthParts } from "./format";
import { STATUS_COLOR } from "./map-panels";
import { JurisdictionActions } from "./jurisdiction-card";
import { useStateTerminology } from "@/lib/state-rules/client";

export function ringEdges(ring: LngLat[]) {
  const open = ring.slice(0, -1);
  const f = localFrame(open[0]);
  const pts = open.map(f.toM);
  const lens = edgeLengths(pts);
  return lens.map((m, i) => ({ i, m, side: edgeFacing(pts, i) }));
}

const HZ_VERDICT = { CLEAR: "CLEAR", WATCH: "NEEDS_ACTION", AFFECTED: "RED_FLAG" } as const;

export function ParcelDrawer({
  feature,
  detail,
  showEdges,
  onShowEdges,
  onClose,
  mobile,
}: {
  feature: Feature<Polygon, ParcelProps>;
  detail: RecordDetail | null;
  showEdges: boolean;
  onShowEdges: (v: boolean) => void;
  onClose: () => void;
  mobile: boolean;
}) {
  const { t, L } = useI18n();
  const p = feature.properties;
  const area = areaParts(p.areaSqm);
  const edges = React.useMemo(() => ringEdges(feature.geometry.coordinates[0]), [feature]);
  const [copied, setCopied] = React.useState(false);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => closeRef.current?.focus({ preventScroll: true }), [feature.id]);
  const side = (s: string) => t(`map.side.${s}` as DictKey);
  const sideOf = (s: string) => t("map.sideOf").replace("{side}", side(s));
  const status = p.status;
  const color = STATUS_COLOR[status];

  const copy = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail.ulpin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked — the ULPIN stays selectable */
    }
  };

  const anim = mobile ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } } : { initial: { x: "105%" }, animate: { x: 0 }, exit: { x: "105%" } };

  return (
    <motion.aside
      {...anim}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
      role="dialog"
      aria-modal="false"
      aria-labelledby="parcel-drawer-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className={cn(
        "absolute z-30 flex flex-col overflow-hidden border border-white/60 bg-white/90 shadow-glass backdrop-blur-xl supports-[backdrop-filter]:bg-white/80",
        mobile ? "inset-x-0 bottom-0 max-h-[58%] rounded-t-2xl" : "bottom-3 right-3 top-3 w-[26rem] rounded-2xl",
      )}
    >
      {mobile && <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-300" aria-hidden />}
      <header className="relative shrink-0 border-b border-slate-200/70 px-5 pb-4 pt-4">
        <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} aria-hidden />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-[10px]">
              {p.taluka} · {p.district}
            </p>
            <h2 id="parcel-drawer-title" className="mt-1 font-display text-xl font-extrabold text-brand-900">
              <span className="num">{p.survey}</span>, {p.village}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.headline ? (
                <RiskChip verdict={status === "UNVERIFIED" ? "NEEDS_ACTION" : status} label={p.headline} pulse={status === "RED_FLAG"} />
              ) : (
                <span className="inline-flex h-7 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600">{t("map.status.UNVERIFIED")}</span>
              )}
              <span className="inline-flex h-7 items-center rounded-full border border-brand-100 bg-brand-50 px-2.5 text-xs font-semibold text-brand-700">{t(`class.${p.landClass}` as DictKey)}</span>
            </div>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label={t("map.close")}>
            <X className="size-5" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
        {/* area */}
        <section className="grid grid-cols-3 gap-2">
          {[
            ["Sq. Ft.", area.sqft],
            ["Guntha", area.guntha],
            ["Acres", area.acres],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200/70">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{k}</p>
              <p className="num text-[15px] font-bold text-brand-900">{v}</p>
            </div>
          ))}
        </section>

        {detail ? (
          <>
            {/* owners + ULPIN */}
            <section className="rounded-xl border border-slate-200/80 bg-white p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Users className="size-3.5" /> {t("map.drawer.owners")} · {detail.rorLabel}
              </p>
              <ul className="mt-1.5 space-y-1">
                {detail.owners.map((o) => (
                  <li key={o.name} className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-slate-800">{o.name}</span>
                    <span className="num shrink-0 text-xs text-slate-500">{o.share}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-brand-50/70 px-2.5 py-2 ring-1 ring-inset ring-brand-100">
                <Fingerprint className="size-4 shrink-0 text-brand-500" />
                <span className="text-xs font-semibold text-brand-700">
                  <Term id="ulpin">ULPIN</Term>
                </span>
                <span className="num select-all font-bold tracking-wider text-brand-900">{detail.ulpin}</span>
                <button type="button" onClick={copy} className="ml-auto rounded-md p-1 text-brand-600 hover:bg-white" aria-label={copied ? t("map.copied") : t("map.copy")}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </button>
              </div>
            </section>

            {/* paper vs ground */}
            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("map.drawer.paperGround")}</p>
              <PaperGround detail={detail} />
            </section>
          </>
        ) : p.note ? null : p.lgd ? (
          <GridNoteLocal stateCode={p.lgd.state} />
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3.5 text-[13px] leading-relaxed text-slate-600">{t("map.grid.note")}</p>
        )}

        {/* boundary dimensions */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Ruler className="size-3.5" /> {t("map.drawer.edges")}
            </p>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <input type="checkbox" checked={showEdges} onChange={(e) => onShowEdges(e.target.checked)} className="size-3.5 accent-brand-700" />
              {t("map.drawer.showEdges")}
            </label>
          </div>
          <ul className="grid grid-cols-2 gap-1.5">
            {edges.map((e) => {
              const l = lengthParts(e.m);
              const enc = detail?.encroachments.find((x) => x.side === e.side);
              const road = detail?.road?.side === e.side;
              return (
                <li key={e.i} className={cn("rounded-lg px-2.5 py-1.5 ring-1 ring-inset", enc ? "bg-flag-soft ring-flag-ring" : "bg-white ring-slate-200/80")}>
                  <p className="flex items-center gap-1 text-[10.5px] font-semibold capitalize text-slate-500">
                    {sideOf(e.side)}
                    {road && <Route className="size-3 text-sky-600" aria-label={t("map.drawer.road")} />}
                  </p>
                  <p className="num font-bold text-slate-800">
                    {l.primary} <span className="text-[11px] font-medium text-slate-500">{l.secondary}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        {detail && (
          <>
            {/* road access */}
            <section
              className={cn(
                "flex items-start gap-2.5 rounded-xl p-3 ring-1 ring-inset",
                detail.road ? "bg-sky-50 text-sky-900 ring-sky-200" : "bg-action-soft text-action ring-action-ring",
              )}
            >
              {detail.road ? <Route className="mt-0.5 size-4 shrink-0" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" />}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{t("map.drawer.road")}</p>
                <p className="mt-0.5 text-[13px] font-semibold leading-snug">
                  {detail.road ? (
                    <>
                      {L(detail.road.name)} · <span className="capitalize">{sideOf(detail.road.side)}</span>
                    </>
                  ) : (
                    t("map.drawer.noRoad")
                  )}
                </p>
              </div>
            </section>

            {detail.encroachments.map((e, i) => (
              <section key={i} className="flex items-start gap-2.5 rounded-xl bg-flag-soft p-3 text-flag ring-1 ring-inset ring-flag-ring">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <p className="text-[13px] leading-snug">
                  <span className="font-semibold">
                    {t("map.drawer.encroach")}: {fmt(e.depthM * M_TO_FT, 1)} ft ({fmt(e.depthM, 2)} m)
                  </span>{" "}
                  · <span className="capitalize">{sideOf(e.side)}</span> — {L(e.by)}
                </p>
              </section>
            ))}

            {/* hazards */}
            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("map.drawer.hazards")}</p>
              <ul className="space-y-1.5">
                {detail.hazards.map((h, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 ring-1 ring-inset ring-slate-200/80">
                    <span className="min-w-0 text-[13px] font-medium leading-snug text-slate-700">{L(h.name)}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="num text-xs text-slate-500">{h.distanceM} m</span>
                      <span className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[HZ_VERDICT[h.status]] }} aria-label={h.status} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {p.alerts && p.alerts.length > 0 && (
              <section className="flex flex-wrap gap-1.5">
                {p.alerts.map((a, i) => (
                  <RiskChip key={i} verdict={a.verdict} label={a.label} size="sm" />
                ))}
              </section>
            )}
            <p className="text-[11px] leading-snug text-slate-400">{detail.source}</p>
          </>
        )}
        {!detail && p.note && <SampleFindings p={p} />}
      </div>

      {/* actions */}
      <footer className="shrink-0 space-y-2 border-t border-slate-200/70 bg-white/70 px-5 py-4">
        {detail ? (
          <>
            <Link
              href={`/report/quick?id=${encodeURIComponent(detail.recordId)}`}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-800 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99]"
            >
              <ShieldCheck className="size-4" /> {t("map.cta.eligibility")} <ArrowRight className="size-4" />
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/calculator?record=${encodeURIComponent(detail.recordId)}`}
                className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-semibold leading-tight text-brand-800 transition hover:border-brand-300"
              >
                <Calculator className="size-4 shrink-0" /> {t("map.cta.cost")}
              </Link>
              <Link
                href={`/deal-tracker?record=${encodeURIComponent(detail.recordId)}`}
                className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-semibold leading-tight text-brand-800 transition hover:border-brand-300"
              >
                <ClipboardCheck className="size-4 shrink-0" /> {t("map.cta.title")}
              </Link>
            </div>
          </>
        ) : p.lgd ? (
          <JurisdictionActions stateCode={p.lgd.state} districtCode={p.lgd.district} />
        ) : (
          <Link href="/" className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-800 text-sm font-semibold text-white hover:bg-brand-700">
            {t("map.grid.search")} <ArrowRight className="size-4" />
          </Link>
        )}
      </footer>
    </motion.aside>
  );
}

function PaperGround({ detail }: { detail: RecordDetail }) {
  const { t } = useI18n();
  const paper = detail.paperAreaSqm, ground = detail.groundAreaSqm;
  const max = Math.max(paper, ground);
  const variance = ((ground - paper) / paper) * 100;
  const tone = Math.abs(variance) < 2 ? "text-clear" : Math.abs(variance) < 8 ? "text-action" : "text-flag";
  const rows: [string, number, string][] = [
    [t("map.drawer.paper"), paper, "bg-brand-700"],
    [t("map.drawer.ground"), ground, Math.abs(variance) < 2 ? "bg-emerald-500" : Math.abs(variance) < 8 ? "bg-amber-500" : "bg-red-500"],
  ];
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
      {rows.map(([label, v, bar]) => (
        <div key={label} className="mb-2 last:mb-0">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-slate-600">{label}</span>
            <span className="num font-semibold text-slate-800">
              {areaParts(v).sqft} sq ft · {areaParts(v).local}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", bar)} style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
        <span className="text-slate-500">
          {t("map.drawer.variance")}: <span className={cn("num font-bold", tone)}>{variance > 0 ? "+" : ""}{fmt(variance, 1)}%</span>
        </span>
        <span className="text-slate-500">
          {t("map.drawer.match")}: <span className={cn("num font-bold", tone)}>{fmt(detail.matchPct, 1)}%</span>
        </span>
      </div>
    </div>
  );
}

/** Pan-India sample parcels: the finding, alerts and the State's own record names. */
function SampleFindings({ p }: { p: ParcelProps }) {
  const { t, L } = useI18n();
  const terms = useStateTerminology(p.lgd?.state ?? null);
  return (
    <>
      <section className="rounded-xl border border-slate-200/80 bg-white p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("map.sample.finding")}</p>
        <p className="mt-1.5 text-[13px] leading-snug text-slate-700">{p.note && L(p.note)}</p>
        {terms.isLocal && (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs">
            <dt className="text-slate-500">{t("map.jur.record")}</dt>
            <dd className="font-semibold text-slate-800">{terms.recordOfRights.en}</dd>
            <dt className="text-slate-500">{t("map.jur.mutation")}</dt>
            <dd className="font-semibold text-slate-800">{terms.mutationRecord.en}</dd>
            <dt className="text-slate-500">{t("map.jur.map")}</dt>
            <dd className="font-semibold text-slate-800">{terms.cadastralMap.en}</dd>
          </dl>
        )}
      </section>
      {p.alerts && p.alerts.length > 0 && (
        <section className="flex flex-wrap gap-1.5">
          {p.alerts.map((a, i) => (
            <RiskChip key={i} verdict={a.verdict} label={a.label} size="sm" />
          ))}
        </section>
      )}
      <p className="text-[11px] leading-snug text-slate-400">{t("map.sample.disclaimer")}</p>
    </>
  );
}

function GridNoteLocal({ stateCode }: { stateCode: number }) {
  const { t } = useI18n();
  const terms = useStateTerminology(stateCode);
  return (
    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3.5 text-[13px] leading-relaxed text-slate-600">
      {t("map.grid.noteLocal").replace("{ror}", terms.recordOfRights.en)}
    </p>
  );
}
