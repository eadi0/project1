"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Ruler } from "lucide-react";
import type { PlotCardData } from "@/lib/intel/plot-card";
import { useI18n } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/utils";
import { ParcelPrism } from "./parcel-prism";
import { RiskChip } from "./risk-chip";

export function PlotIntelCard({ card, index = 0 }: { card: PlotCardData; index?: number }) {
  const { t, L } = useI18n();
  const agri = card.landClass === "AGRICULTURAL";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.04, ease: [0.2, 0.7, 0.3, 1] }}
      className="h-full"
    >
      <Link
        href={`/report/quick?id=${card.id}`}
        className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-card p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`${card.village} ${card.survey} — ${L(card.risk.label)}`}
      >
        <div className="flex gap-3">
          <div className="rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-200/70">
            <ParcelPrism outline={card.outline} verdict={card.verdict} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate font-display text-base font-bold text-brand-800">{card.village}</p>
              <ArrowUpRight className="size-4 shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-700" />
            </div>
            <p className="num text-sm font-medium text-brand-600">
              {card.stateCode === "KA" ? "Sy." : "Gat"} {card.survey}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {card.taluka} · {card.city}
            </p>
            <span
              className={
                "mt-2 inline-flex h-6 items-center rounded-md px-2 text-[11px] font-semibold " +
                (agri ? "bg-lime-50 text-lime-800 ring-1 ring-inset ring-lime-200" : "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200")
              }
            >
              {t(`class.${card.landClass}`)}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-600 ring-1 ring-inset ring-slate-200/70">
          <Ruler className="size-3.5 shrink-0 text-slate-400" />
          <span className="num font-semibold text-brand-800">{formatNumber(card.areaSqft, 0)}</span> sq ft
          <span className="text-slate-300">|</span>
          <span className="num font-semibold text-brand-800">{formatNumber(card.areaGuntha, 2)}</span> {L({ en: "Guntha", mr: "गुंठे", hi: "गुंठा" })}
        </div>

        <div className="mt-3 flex min-h-[3.5rem] flex-wrap content-start gap-1.5">
          <RiskChip verdict={card.risk.verdict} label={card.risk.label} pulse={card.risk.verdict === "RED_FLAG"} />
          {card.alerts.slice(0, 2).map((a, i) => (
            <RiskChip key={i} verdict={a.verdict} label={a.label} size="sm" />
          ))}
          {card.alerts.length > 2 && (
            <span className="inline-flex h-6 items-center rounded-full bg-slate-100 px-2 text-[11px] font-semibold text-slate-600">+{card.alerts.length - 2}</span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-dashed border-slate-200 pt-3 text-[11px] text-muted-foreground">
          <span className="num tracking-tight">{card.ulpin}</span>
          <span>
            {t("twin.match")} <span className="num font-semibold text-brand-800">{card.matchPct.toFixed(1)}%</span>
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
