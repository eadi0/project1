"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, ClipboardList, FileWarning, Gavel, Landmark, RotateCcw, Timer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Term } from "@/components/glossary/term";
import { AutoTerms } from "@/components/glossary/auto-terms";
import { useI18n } from "@/lib/i18n/context";
import { useSelectedParcel } from "@/lib/parcel/context";
import { useStateTerminology } from "@/lib/state-rules/client";
import { QUESTIONS, bandOf, documentChecklist, riskScore, type Answer, type QuestionId } from "@/lib/quick-check/prescreen";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

const BAND_STYLE = {
  LOW: { ring: "stroke-emerald-500", text: "text-clear", bg: "bg-clear-soft border-clear-ring" },
  MODERATE: { ring: "stroke-amber-500", text: "text-action", bg: "bg-action-soft border-action-ring" },
  HIGH: { ring: "stroke-rose-500", text: "text-flag", bg: "bg-flag-soft border-flag-ring" },
} as const;

/** 60-second Buyer & Plot Risk Pre-Screener (state-aware through the active plot). */
export function PreScreener() {
  const { t, L } = useI18n();
  const { parcel } = useSelectedParcel();
  const terms = useStateTerminology(parcel?.stateCode ?? null);
  const [answers, setAnswers] = React.useState<Partial<Record<QuestionId, Answer>>>({});
  const answered = Object.keys(answers).length;
  const done = answered === QUESTIONS.length;
  const score = riskScore(answers);
  const band = bandOf(score);
  const docs = documentChecklist(answers, {
    ror: terms.recordOfRights.short,
    mutation: terms.mutationRecord.short,
    rorGlossary: terms.recordOfRights.glossaryId,
    mutationGlossary: terms.mutationRecord.glossaryId,
  });
  const ror = terms.recordOfRights.short;

  return (
    <Card id="pre-screener" className="overflow-hidden">
      <CardHeader className="border-b bg-gradient-to-br from-brand-50 to-white">
        <p className="eyebrow flex items-center gap-2">
          <Timer className="size-4" /> {t("qc.eyebrow")}
        </p>
        <CardTitle className="text-2xl">{t("qc.title")}</CardTitle>
        <CardDescription>{t("qc.blurb").replace("{state}", parcel?.stateName ?? t("qc.anyState"))}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 p-5 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <ol className="space-y-3">
          {QUESTIONS.map((q, i) => {
            const a = answers[q.id];
            const risky = a === q.risky || a === "unsure";
            return (
              <li key={q.id} className={cn("rounded-xl border p-3.5 transition-colors", a ? (risky ? "border-action-ring bg-action-soft/40" : "border-clear-ring bg-clear-soft/40") : "bg-card")}>
                <p className="flex gap-2 text-sm font-medium text-brand-900">
                  <span className="num mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">{i + 1}</span>
                  <span>{L(q.text).replace("{ror}", ror)}</span>
                </p>
                <p className="ml-7 mt-1 text-xs text-muted-foreground"><AutoTerms text={L(q.help)} /></p>
                <div role="radiogroup" aria-label={L(q.text).replace("{ror}", ror)} className="ml-7 mt-2.5 flex flex-wrap gap-1.5">
                  {(["yes", "no", "unsure"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={a === v}
                      onClick={() => setAnswers((s) => ({ ...s, [q.id]: v }))}
                      className={cn(
                        "min-w-16 rounded-full border px-3 py-1 text-xs font-semibold transition",
                        a === v ? "border-brand-800 bg-brand-800 text-white" : "border-slate-200 bg-white text-brand-800 hover:border-brand-400",
                      )}
                    >
                      {t(`qc.${v}` as DictKey)}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <div className={cn("rounded-2xl border p-4", done ? BAND_STYLE[band].bg : "bg-slate-50")}>
            <div className="flex items-center gap-4">
              <ScoreRing score={score} band={band} progress={answered / QUESTIONS.length} />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("qc.score")}</p>
                {done ? (
                  <p className={cn("text-lg font-bold leading-tight", BAND_STYLE[band].text)}>{t(`qc.band.${band}` as DictKey)}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("qc.progress").replace("{n}", String(answered)).replace("{total}", String(QUESTIONS.length))}</p>
                )}
                {done && <p className="mt-1 text-xs leading-snug text-foreground/80">{t(`qc.advice.${band}` as DictKey)}</p>}
              </div>
            </div>
            {answered > 0 && (
              <button type="button" onClick={() => setAnswers({})} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-brand-700">
                <RotateCcw className="size-3" /> {t("qc.reset")}
              </button>
            )}
          </div>

          <div className="rounded-2xl border bg-card p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
              <ClipboardList className="size-4 text-brand-600" /> {t("qc.docs")}
            </p>
            <ul className="mt-2.5 space-y-2">
              {docs.map((d) => (
                <motion.li key={d.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2 text-[13px] leading-snug">
                  {d.because ? <FileWarning className="mt-0.5 size-4 shrink-0 text-action" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-clear" />}
                  <span>{d.glossaryId ? <Term id={d.glossaryId}>{L(d.text)}</Term> : L(d.text)}</span>
                </motion.li>
              ))}
            </ul>
          </div>

          {done && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Button asChild>
                <Link href={parcel?.recordId ? `/deal-tracker?record=${parcel.recordId}` : "/deal-tracker"}>
                  <Gavel /> {t("qc.ctaEscrow")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={parcel ? `/state-rules?state=${parcel.stateCode}` : "/state-rules"}>
                  <Landmark /> {t("qc.ctaRules")}
                </Link>
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreRing({ score, band, progress }: { score: number; band: keyof typeof BAND_STYLE; progress: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const shown = progress < 1 ? progress : score / 100;
  return (
    <div className="relative size-16 shrink-0">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={r} className="fill-none stroke-slate-200" strokeWidth="6" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          className={cn("fill-none", progress < 1 ? "stroke-brand-400" : BAND_STYLE[band].ring)}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - shown) }}
          initial={false}
        />
      </svg>
      <span className="num absolute inset-0 flex items-center justify-center text-lg font-bold text-brand-900">{progress < 1 ? "–" : score}</span>
    </div>
  );
}
