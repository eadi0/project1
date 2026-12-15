"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Database, FileSignature, Gavel, Lock, MapPinned, Scale, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlotSearch } from "@/components/lookup/plot-search";
import { Term } from "@/components/glossary/term";
import { PlotIntelCard } from "@/components/intel/plot-intel-card";
import { RiskChip } from "@/components/intel/risk-chip";
import { HeroPreviewCard } from "./hero-preview-card";
import { CoreProtections } from "./core-protections";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import type { PlotCardData } from "@/lib/intel/plot-card";
import type { HeroPreview } from "@/lib/intel/hero-preview";
import { useI18n } from "@/lib/i18n/context";

const fadeUp = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } };

export function HomeView({
  packs,
  upcoming,
  cards,
  preview,
}: {
  packs: RulePackSummary[];
  upcoming: UpcomingState[];
  cards: PlotCardData[];
  preview: HeroPreview | null;
}) {
  const { t, L } = useI18n();
  const pills = [
    { icon: ShieldCheck, label: t("trust.buyerSide") },
    { icon: Scale, label: <Term id="empanelled-advocate">{t("trust.advocates")}</Term> },
    { icon: Lock, label: <Term id="dpdp">{t("trust.dpdp")}</Term> },
  ];

  return (
    <>
      <section className="bg-hero-mesh relative overflow-hidden border-b border-slate-200/70">
        <div className="bg-shield-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_30%_20%,black,transparent_70%)]" aria-hidden />
        <div className="container relative grid items-start gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14 lg:py-16">
          <div className="min-w-0">
            <motion.div {...fadeUp} transition={{ duration: 0.45 }}>
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-200 bg-white/70 px-3 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-pulse-ring rounded-full bg-clear" />
                  <span className="relative size-2 rounded-full bg-clear" />
                </span>
                {t("home.eyebrow")}
              </span>
              {/* min-heights reserve the longest (English) footprint so switching language never moves the search dock */}
              <h1 className="mt-5 min-h-[3.15em] text-balance text-4xl font-extrabold leading-[1.05] text-brand-900 sm:min-h-[2.1em] sm:text-5xl lg:min-h-[3.15em] lg:text-5xl xl:min-h-[2.1em] xl:text-[3.6rem]">
                {t("home.title")}
              </h1>
              <p className="mt-4 min-h-[8.2em] max-w-xl text-pretty text-base leading-relaxed text-slate-600 sm:min-h-[4.9em] sm:text-lg lg:min-h-[6.5em] xl:min-h-[4.9em]">{t("home.subtitle")}</p>
              <ul className="mt-5 flex min-h-[7rem] flex-wrap content-start gap-2 sm:min-h-[4.5rem] xl:min-h-0">
                {pills.map((p, i) => (
                  <li key={i} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-3 text-xs font-semibold text-brand-800 shadow-sm">
                    <p.icon className="size-3.5 text-clear" /> {p.label}
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div {...fadeUp} transition={{ duration: 0.45, delay: 0.12 }} className="glass mt-7 rounded-2xl p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between px-1">
                <p className="flex items-center gap-2 font-display text-sm font-bold text-brand-800">
                  <MapPinned className="size-4 text-brand-500" /> {t("home.dock.title")}
                </p>
                <span className="eyebrow hidden text-[10px] sm:inline">{t("home.hero.kicker")}</span>
              </div>
              <PlotSearch packs={packs} upcoming={upcoming} variant="dock" />
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55, delay: 0.15 }} className="min-w-0 lg:pt-6">
            {preview && <HeroPreviewCard preview={preview} />}
          </motion.div>
        </div>
      </section>

      <CoreProtections sampleId={(cards.find((c) => c.verdict !== "CLEAR") ?? cards[0])?.id ?? ""} />

      <section className="container mt-16">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">{t("home.tryDemo")}</p>
            <h2 className="mt-1 text-2xl font-bold text-brand-900 sm:text-3xl">{t("samples.title")}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("samples.sub")}</p>
          </div>
          <div className="mt-3 flex gap-2 text-[11px] font-semibold sm:mt-0">
            <RiskChip verdict="CLEAR" label={t("verdict.CLEAR")} size="sm" />
            <RiskChip verdict="NEEDS_ACTION" label={t("verdict.NEEDS_ACTION")} size="sm" />
            <RiskChip verdict="RED_FLAG" label={t("severity.BLOCK")} size="sm" />
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c, i) => (
            <PlotIntelCard key={c.id} card={c} index={i} />
          ))}
        </div>
      </section>

      <section className="container mt-16">
        <h2 className="text-center text-2xl font-bold text-brand-900 sm:text-3xl">{t("home.how")}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Database, title: t("home.step1.title"), body: t("home.step1.body"), extra: <><Term id="seven-twelve" /> · <Term id="ulpin" /> · <Term id="bhu-naksha" /></> },
            { icon: Scale, title: t("home.step2.title"), body: t("home.step2.body"), extra: <><Term id="tukde-bandi" /> · <Term id="khata" /> · <Term id="ptcl" /></> },
            { icon: FileSignature, title: t("home.step3.title"), body: t("home.step3.body"), extra: <><Term id="encumbrance-certificate" /> · <Term id="ecourts" /></> },
          ].map((s, i) => (
            <Card key={i} className="relative overflow-hidden">
              <CardContent className="p-6 pt-6">
                <span className="num absolute right-4 top-3 text-5xl font-bold text-brand-50">0{i + 1}</span>
                <div className="flex size-11 items-center justify-center rounded-xl bg-brand-800 text-white shadow-sm shadow-brand-900/30">
                  <s.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-brand-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                <p className="mt-3 text-xs text-brand-600">{s.extra}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="container mt-16">
        <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-card p-6 shadow-sm md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-brand-900">
              <ShieldCheck className="size-5" /> {t("home.liveStates")}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {packs.map((p) => (
                <Badge key={p.stateCode} variant="clear" className="px-3 py-1 text-sm">
                  {L(p.stateName)} · v{p.version} · {p.ruleCount} rules
                </Badge>
              ))}
              {upcoming.map((u) => (
                <Badge key={u.stateCode} variant="outline" className="px-3 py-1 text-sm text-muted-foreground">
                  {L(u.name)} · {t("home.comingSoon")} ({u.eta})
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/calculator" className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium text-brand-700 hover:bg-secondary">
              <Gavel className="size-4" /> {t("nav.calculator")}
            </Link>
            <Link href="/deal-tracker" className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-brand-600">
              {t("nav.tracker")} <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
