"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Database, FileSignature, Gavel, MapPinned, Scale, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlotSearch } from "@/components/lookup/plot-search";
import { TrustStrip } from "@/components/layout/trust-strip";
import { VerdictBadge } from "@/components/status/verdict";
import { Term } from "@/components/glossary/term";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import type { Localized, Verdict } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";

export interface SamplePlot {
  id: string;
  label: string;
  sub: string;
  stateCode: string;
  verdict: Verdict;
  headline: Localized;
}

const fadeUp = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } };

export function HomeView({ packs, upcoming, samples }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; samples: SamplePlot[] }) {
  const { t, L } = useI18n();

  return (
    <>
      <section className="relative overflow-hidden bg-brand-700 text-white">
        <div className="bg-shield-grid absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="absolute -right-32 -top-32 size-[420px] rounded-full bg-brand-500/30 blur-3xl" aria-hidden />
        <div className="container relative pb-28 pt-14 sm:pt-20">
          <motion.div {...fadeUp} transition={{ duration: 0.5 }} className="max-w-3xl">
            <Badge className="border-brand-400/40 bg-brand-600/60 text-brand-50">
              <MapPinned /> {t("home.eyebrow")}
            </Badge>
            <h1 className="mt-5 text-balance font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">{t("home.title")}</h1>
            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-brand-100 sm:text-lg">{t("home.subtitle")}</p>
          </motion.div>
          <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0.15 }} className="mt-8">
            <TrustStrip variant="dark" className="justify-start" />
          </motion.div>
        </div>
      </section>

      <section className="container relative -mt-20">
        <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0.2 }}>
          <Card className="shadow-lift">
            <CardContent className="p-4 pt-4 sm:p-6 sm:pt-6">
              <PlotSearch packs={packs} upcoming={upcoming} />
            </CardContent>
          </Card>
        </motion.div>
      </section>

      <section className="container mt-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-brand-700">{t("home.tryDemo")}</h2>
            <p className="text-sm text-muted-foreground">Real-world scenarios from Pune and Bengaluru, with fictitious owners.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {samples.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}>
              <Link
                href={`/report/quick?id=${s.id}`}
                className="group flex h-full flex-col justify-between rounded-xl border bg-card p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-brand-700">{s.label}</p>
                    <Badge variant="outline" className="shrink-0">{s.stateCode === "MH" ? "Pune" : "Bengaluru"}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.sub}</p>
                  <p className="mt-3 line-clamp-2 text-sm text-foreground/80">{L(s.headline)}</p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <VerdictBadge verdict={s.verdict} short />
                  <ArrowRight className="size-4 text-brand-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="container mt-16">
        <h2 className="text-center font-serif text-3xl font-semibold text-brand-700">{t("home.how")}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Database, title: t("home.step1.title"), body: t("home.step1.body"), extra: <><Term id="seven-twelve" /> · <Term id="ulpin" /> · <Term id="bhu-naksha" /></> },
            { icon: Scale, title: t("home.step2.title"), body: t("home.step2.body"), extra: <><Term id="tukde-bandi" /> · <Term id="khata" /> · <Term id="ptcl" /></> },
            { icon: FileSignature, title: t("home.step3.title"), body: t("home.step3.body"), extra: <><Term id="encumbrance-certificate" /> · <Term id="ecourts" /></> },
          ].map((s, i) => (
            <Card key={i} className="relative overflow-hidden">
              <CardContent className="p-6 pt-6">
                <span className="absolute right-4 top-3 font-serif text-5xl font-bold text-brand-50">{i + 1}</span>
                <div className="flex size-11 items-center justify-center rounded-lg bg-brand-700 text-white">
                  <s.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-brand-700">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                <p className="mt-3 text-xs text-brand-600">{s.extra}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="container mt-16">
        <div className="grid gap-4 rounded-2xl border bg-card p-6 shadow-card md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-brand-700">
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
