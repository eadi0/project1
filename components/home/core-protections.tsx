"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, BadgeCheck, Box, FileText, GitFork, Globe2, Landmark, Lock, Radar, Scale, ShieldCheck } from "lucide-react";
import { Term } from "@/components/glossary/term";
import { SampleReportModal } from "@/components/deal/sample-report-modal";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

const ITEMS: { key: string; icon: typeof Box; tint: string; href: (id: string) => string; term?: string }[] = [
  { key: "boundary", icon: Box, tint: "from-sky-500/15 to-sky-500/5 text-sky-700", href: (id) => `/report/quick?id=${id}&tab=twin`, term: "bhu-naksha" },
  { key: "family", icon: GitFork, tint: "from-violet-500/15 to-violet-500/5 text-violet-700", href: (id) => `/report/quick?id=${id}&tab=family`, term: "hakka-sod-patra" },
  { key: "hazard", icon: Radar, tint: "from-amber-500/20 to-amber-500/5 text-amber-700", href: (id) => `/report/quick?id=${id}&tab=hazard`, term: "flood-lines" },
  { key: "escrow", icon: Lock, tint: "from-emerald-500/15 to-emerald-500/5 text-emerald-700", href: () => "/deal-tracker" },
  { key: "watchdog", icon: Globe2, tint: "from-rose-500/15 to-rose-500/5 text-rose-700", href: () => "/deal-tracker" },
];

/** The five core protections, each opening a live sample of that feature. */
export function CoreProtections({ sampleId }: { sampleId: string }) {
  const { t } = useI18n();
  const badges = [
    { icon: ShieldCheck, label: t("trust.buyerSide") },
    { icon: Scale, label: <Term id="empanelled-advocate">{t("trust.advocates")}</Term> },
    { icon: Lock, label: <Term id="dpdp">{t("trust.dpdp")}</Term> },
    { icon: Landmark, label: t("prot.badge.escrow") },
    { icon: BadgeCheck, label: t("prot.badge.states") },
  ];
  return (
    <section className="container mt-16" aria-labelledby="prot-h">
      <div className="text-center">
        <p className="eyebrow">{t("prot.eyebrow")}</p>
        <h2 id="prot-h" className="mt-1 text-2xl font-bold text-brand-900 sm:text-3xl">{t("prot.title")}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{t("prot.sub")}</p>
      </div>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {ITEMS.map((it, i) => (
          <motion.li key={it.key} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ delay: i * 0.06 }} className="h-full">
            <Link
              href={it.href(sampleId)}
              className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between">
                <span className={cn("flex size-11 items-center justify-center rounded-xl bg-gradient-to-br", it.tint)}>
                  <it.icon className="size-5" />
                </span>
                <span className="num text-3xl font-bold text-brand-50">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-bold leading-snug text-brand-900">{t(`prot.${it.key}.title` as DictKey)}</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">{t(`prot.${it.key}.body` as DictKey)}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 group-hover:underline">
                {t("prot.see")} <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
          </motion.li>
        ))}
      </ol>
      <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 shadow-sm md:flex-row md:justify-between">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-medium text-brand-800 md:justify-start" aria-label={t("prot.trust")}>
          {badges.map((b, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <b.icon className="size-4 text-clear" /> {b.label}
            </li>
          ))}
        </ul>
        <div className="flex shrink-0 flex-wrap justify-center gap-2">
          <SampleReportModal
            trigger={
              <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium text-brand-700 hover:bg-secondary">
                <FileText className="size-4" /> {t("prot.sampleTitle")}
              </button>
            }
          />
          <Link href={`/report/quick?id=${sampleId}`} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-800 px-3 text-sm font-medium text-white hover:bg-brand-700">
            {t("prot.sampleQuick")} <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
