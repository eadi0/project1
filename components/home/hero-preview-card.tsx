"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Radio } from "lucide-react";
import { IsoTerrain } from "@/components/intel/iso-terrain";
import { RiskChip } from "@/components/intel/risk-chip";
import type { HeroPreview } from "@/lib/intel/hero-preview";
import { useI18n } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";

const CHIP_POS = ["left-3 top-[5.5rem] sm:-left-6", "right-3 top-[45%] sm:-right-6", "bottom-[8.5rem] left-3 sm:-left-6"];

/** "Live Sample Preview" — a slowly orbiting 3D twin of a real sample plot with data-driven status chips. */
export function HeroPreviewCard({ preview }: { preview: HeroPreview }) {
  const { t, L } = useI18n();
  const { card } = preview;
  const pts = (a: Array<[number, number]>) => a.map(([x, y]) => ({ x, y }));
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-200/50 via-transparent to-emerald-200/40 blur-2xl" aria-hidden />
      <div className="overflow-hidden rounded-3xl border border-brand-800/40 bg-brand-900 text-white shadow-[0_30px_80px_-30px_rgba(7,31,32,0.7)]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              <Radio className="size-3.5" /> {t("home.preview.live")}
            </p>
            <p className="mt-0.5 truncate font-display text-lg font-bold">
              {card.village}, {card.taluka} — <span className="num font-semibold text-brand-100">Gat {card.survey}</span>
            </p>
          </div>
          <span className="num hidden shrink-0 rounded-md bg-white/10 px-2 py-1 text-[11px] text-brand-100 sm:inline">{card.ulpin}</span>
        </div>

        <div className="relative bg-[radial-gradient(ellipse_at_center,rgba(31,107,102,0.45),transparent_70%)] px-2 pt-2">
          <IsoTerrain
            paper={pts(preview.paper)}
            ground={pts(preview.ground)}
            overlap={pts(preview.overlap)}
            reliefM={preview.reliefM}
            seed={card.id}
            autoRotate
            interactive
            tone="dark"
            yaw={-30}
            pitch={32}
            label={`3D boundary preview of ${card.village} ${card.survey}`}
          />
        </div>

        <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 text-center">
          <Stat k="Sq ft" v={formatNumber(card.areaSqft, 0)} />
          <Stat k={L({ en: "Guntha", mr: "गुंठे", hi: "गुंठा" })} v={formatNumber(card.areaGuntha, 1)} />
          <Stat k={t("twin.match")} v={`${card.matchPct.toFixed(1)}%`} />
        </div>
        <Link
          href={`/report/quick?id=${card.id}`}
          className="group flex items-center justify-between gap-2 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-white/[0.08]"
        >
          {t("home.preview.open")} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      {preview.chips.map((c, i) => (
        <motion.div
          key={c.key}
          initial={{ opacity: 0, y: 8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.5 + i * 0.15, duration: 0.4 }}
          className={cn("pointer-events-none absolute z-10", CHIP_POS[i])}
        >
          <div className="animate-float rounded-xl border border-white/70 bg-white/90 px-3 py-2 shadow-glass backdrop-blur" style={{ animationDelay: `${i * 0.8}s` }}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t(c.key)}</p>
            <RiskChip verdict={c.verdict} label={c.value} size="sm" className="mt-1" />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="px-2 py-3">
      <p className="num text-base font-semibold text-white">{v}</p>
      <p className="text-[11px] text-brand-200">{k}</p>
    </div>
  );
}
