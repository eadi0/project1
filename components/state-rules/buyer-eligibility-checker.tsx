"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, FileCheck2, Flag, Gavel, Globe2, Home, Landmark, Sprout, Trees, UserRound, UserX } from "lucide-react";
import { BUYER_KINDS, LAND_KINDS, PURPOSES, evaluateStateEligibility, type BuyerKind, type LandKind, type Purpose } from "@/lib/state-rules/engine";
import type { StateLandRules, StateLandRulesFile } from "@/lib/state-rules/types";
import { useI18n } from "@/lib/i18n/context";
import { AutoTerms } from "@/components/glossary/auto-terms";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { VERDICT_STYLE } from "./ui";
import { cn } from "@/lib/utils";

const BUYER_ICON: Record<BuyerKind, typeof UserRound> = { RESIDENT_AGRICULTURIST: Sprout, RESIDENT_NON_AGRICULTURIST: UserX, NRI_OCI: Globe2, COMPANY_TRUST: Building2 };
const LAND_ICON: Record<LandKind, typeof UserRound> = { AGRICULTURAL: Sprout, NON_AGRICULTURAL: Home, PROTECTED: Trees };
const PURPOSE_ICON: Record<Purpose, typeof UserRound> = { FARMING: Sprout, RESIDENTIAL: Home, COMMERCIAL: Landmark };

/**
 * "Can I buy land here?" — three questions, one instant verdict for the selected
 * State / UT. Pure client-side over the statutory dataset; no network call.
 */
export function BuyerEligibilityChecker({ rules, general, idPrefix = "elig" }: { rules: StateLandRules; general?: StateLandRulesFile["general"]; idPrefix?: string }) {
  const { t } = useI18n();
  const [buyer, setBuyer] = React.useState<BuyerKind | null>(null);
  const [land, setLand] = React.useState<LandKind | null>(null);
  const [purpose, setPurpose] = React.useState<Purpose | null>(null);

  const result = React.useMemo(
    () => (buyer && land && purpose ? evaluateStateEligibility(rules, { buyer, land, purpose }, general) : null),
    [rules, general, buyer, land, purpose],
  );

  return (
    <div className="space-y-4">
      <Question<BuyerKind> id={`${idPrefix}-buyer`} title={t("sr.q.buyer")} options={BUYER_KINDS} value={buyer} onChange={setBuyer} icon={BUYER_ICON} label={(k) => t(`sr.buyer.${k}` as DictKey)} cols="sm:grid-cols-4" />
      <Question<LandKind> id={`${idPrefix}-land`} title={t("sr.q.land")} options={LAND_KINDS} value={land} onChange={setLand} icon={LAND_ICON} label={(k) => t(`sr.land.${k}` as DictKey)} cols="sm:grid-cols-3" />
      <Question<Purpose> id={`${idPrefix}-purpose`} title={t("sr.q.purpose")} options={PURPOSES} value={purpose} onChange={setPurpose} icon={PURPOSE_ICON} label={(k) => t(`sr.purpose.${k}` as DictKey)} cols="sm:grid-cols-3" />

      <div aria-live="polite">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-muted-foreground">
              {t("sr.answerAll")}
            </motion.p>
          ) : (
            <motion.div key={`${buyer}${land}${purpose}${rules.stateCode}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
              <VerdictBox verdict={result.verdict} headline={result.headline} />
              <Block icon={Gavel} title={t("sr.why")}>
                <ul className="space-y-2">
                  {result.reasons.map((r, i) => {
                    const S = VERDICT_STYLE[r.verdict];
                    return (
                      <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
                        <S.icon className={cn("mt-0.5 size-4 shrink-0", S.box.split(" ").find((c) => c.startsWith("text-")))} aria-label={t(`sr.verdict.${r.verdict}` as DictKey)} />
                        <span>
                          {r.text}
                          {r.basis && <span className="ml-1 text-xs text-muted-foreground">({r.basis})</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Block>
              {result.permissions.length > 0 && (
                <Block icon={Landmark} title={t("sr.permissions")}>
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
                    {result.permissions.map((p) => <li key={p}><AutoTerms text={p} /></li>)}
                  </ol>
                </Block>
              )}
              <Block icon={FileCheck2} title={t("sr.documents")}>
                <ul className="space-y-1 text-sm text-slate-700">
                  {result.documents.map((d) => (
                    <li key={d} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-400" aria-hidden />
                      <span><AutoTerms text={d} /></span>
                    </li>
                  ))}
                </ul>
              </Block>
              <Block icon={Flag} title={t("sr.redFlags")} tone="flag">
                <ul className="space-y-1 text-sm text-slate-700">
                  {result.redFlags.map((d) => (
                    <li key={d} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-flag" aria-hidden />
                      <span><AutoTerms text={d} /></span>
                    </li>
                  ))}
                </ul>
              </Block>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function VerdictBox({ verdict, headline }: { verdict: keyof typeof VERDICT_STYLE; headline: string }) {
  const { t } = useI18n();
  const S = VERDICT_STYLE[verdict];
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border p-3.5", S.box)}>
      <S.icon className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div className="min-w-0">
        <span className={cn("inline-block rounded px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide", S.chip)}>{t(`sr.verdict.${verdict}` as DictKey)}</span>
        <p className="mt-1 font-semibold leading-snug text-slate-900">{headline}</p>
      </div>
    </div>
  );
}

function Block({ icon: Icon, title, children, tone }: { icon: typeof Gavel; title: string; children: React.ReactNode; tone?: "flag" }) {
  return (
    <section className={cn("rounded-xl border bg-white p-3.5", tone === "flag" && "border-flag-ring/70")}>
      <h4 className={cn("mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground", tone === "flag" && "text-flag")}>
        <Icon className="size-3.5" aria-hidden /> {title}
      </h4>
      {children}
    </section>
  );
}

function Question<K extends string>({
  id,
  title,
  options,
  value,
  onChange,
  icon,
  label,
  cols,
}: {
  id: string;
  title: string;
  options: readonly K[];
  value: K | null;
  onChange: (k: K) => void;
  icon: Record<K, typeof UserRound>;
  label: (k: K) => string;
  cols: string;
}) {
  return (
    <fieldset>
      <legend id={id} className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </legend>
      <div role="radiogroup" aria-labelledby={id} className={cn("grid grid-cols-2 gap-1.5", cols)}>
        {options.map((k) => {
          const Icon = icon[k] as typeof UserRound;
          const on = value === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(k)}
              className={cn(
                "flex min-h-[3rem] items-center gap-2 rounded-lg border bg-white px-2.5 py-2 text-left text-[13px] font-medium leading-tight text-slate-700 transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on && "border-brand-600 bg-brand-50 text-brand-900 ring-1 ring-brand-600",
              )}
            >
              <Icon className={cn("size-4 shrink-0", on ? "text-brand-700" : "text-brand-400")} aria-hidden />
              {label(k)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
