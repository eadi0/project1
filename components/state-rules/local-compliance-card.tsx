"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpenText, ChevronDown, ExternalLink, Info, Languages, Scale } from "lucide-react";
import type { StateLandRules, TermKey } from "@/lib/state-rules/types";
import { TERM_KEYS } from "@/lib/state-rules/types";
import { useI18n } from "@/lib/i18n/context";
import { AutoTerms } from "@/components/glossary/auto-terms";
import { terminologyFor } from "@/lib/state-rules/client";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { LocalTermLabel, STATUS_STYLE, Segmented, fill } from "./ui";
import { cn } from "@/lib/utils";

const TERM_LABEL: Record<TermKey, DictKey> = {
  recordOfRights: "sr.term.recordOfRights",
  mutationRecord: "sr.term.mutationRecord",
  cadastralMap: "sr.term.cadastralMap",
  subDivisionUnit: "sr.term.subDivisionUnit",
  parcelNumber: "sr.term.parcelNumber",
};

/** English ↔ state-script switch for revenue terms. Defaults to English. */
export function useScriptToggle(rules: StateLandRules | null) {
  const [script, setScript] = React.useState<"en" | "local">("en");
  React.useEffect(() => setScript("en"), [rules?.stateCode]);
  const hasLocal = !!rules && TERM_KEYS.some((k) => rules.localTerminology[k].local);
  const language = rules?.primaryLocalLanguages.find((l) => l !== "English") ?? null;
  return { script: hasLocal ? script : ("en" as const), setScript, hasLocal, language };
}

/**
 * State-specific compliance summary: who may buy farmland, the local names of
 * every revenue record, and the key statutory facts, with a legal disclaimer.
 */
export function LocalComplianceCard({
  rules,
  disclaimer,
  variant = "full",
  onCheck,
  guideHref,
  className,
}: {
  rules: StateLandRules;
  disclaimer: string;
  variant?: "compact" | "full";
  onCheck?: () => void;
  guideHref?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const { script, setScript, hasLocal, language } = useScriptToggle(rules);
  const ar = rules.agriculturistRestriction;
  const compact = variant === "compact";

  return (
    <section aria-label={`${rules.stateName} — ${t("sr.title")}`} className={cn("rounded-xl border border-slate-200 bg-white", compact ? "p-3.5" : "p-4 sm:p-5", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Scale className="size-3.5 text-brand-500" aria-hidden /> {t("sr.cardEyebrow")}
          </p>
          <h3 className="mt-0.5 text-base font-bold text-brand-900">
            {rules.stateName}
            {rules.localName && <span className="ml-1.5 font-medium text-muted-foreground">{rules.localName}</span>}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLE[ar.status])}>{t(`sr.status.${ar.status}` as DictKey)}</span>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">{t(`sr.coverage.${rules.coverage}` as DictKey)}</span>
        </div>
      </header>

      <p className={cn("mt-2.5 text-sm leading-relaxed text-slate-700", compact && "line-clamp-3")}>{ar.summary}</p>

      {/* Local revenue vocabulary */}
      <div className="mt-3.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Languages className="size-3.5" aria-hidden /> {t("sr.terms")}
          </h4>
          {hasLocal && language && (
            <Segmented
              label={t("sr.scriptToggle")}
              value={script}
              onChange={setScript}
              options={[
                { value: "en", label: "English" },
                { value: "local", label: language },
              ]}
            />
          )}
        </div>
        <dl className={cn("grid gap-x-4 gap-y-1.5 text-sm", !compact && "sm:grid-cols-2")}>
          {(compact ? (["recordOfRights", "mutationRecord", "cadastralMap", "subDivisionUnit"] as TermKey[]) : TERM_KEYS).map((k) => (
            <div key={k} className="flex min-w-0 items-baseline justify-between gap-2 border-b border-dashed border-slate-200 py-1">
              <dt className="shrink-0 text-xs text-muted-foreground">{t(TERM_LABEL[k])}</dt>
              <dd className="min-w-0 break-words text-right font-medium text-brand-800">
                <LocalTermLabel term={rules.localTerminology[k]} script={script} />
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {!compact && <Facts rules={rules} />}

      {(onCheck || guideHref) && (
        <div className="mt-3.5 flex flex-wrap gap-2">
          {onCheck && (
            <button type="button" onClick={onCheck} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-800 px-3 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Scale className="size-4" aria-hidden /> {t("sr.check")}
            </button>
          )}
          {guideHref && (
            <Link href={guideHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-brand-800 transition hover:bg-brand-50">
              <BookOpenText className="size-4" aria-hidden /> {t("sr.openGuide")}
            </Link>
          )}
        </div>
      )}

      <p className="mt-3.5 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
        <Info className="mt-px size-3 shrink-0" aria-hidden />
        <span>
          {disclaimer} {fill(t("sr.reviewed"), { date: rules.lastReviewed })}
        </span>
      </p>
    </section>
  );
}

function Facts({ rules }: { rules: StateLandRules }) {
  const { t } = useI18n();
  const terms = terminologyFor(rules);
  const sd = rules.stampDutyAndRegistration;
  const items: { key: DictKey; body: React.ReactNode; open?: boolean }[] = [
    {
      key: "sr.facts.acts",
      open: true,
      body: (
        <ul className="space-y-1.5">
          {rules.governingActs.map((a) => (
            <li key={a.name}>
              <span className="font-medium text-slate-800">{a.name}</span>
              {a.note && <span className="block text-xs text-muted-foreground">{a.note}</span>}
            </li>
          ))}
        </ul>
      ),
    },
    { key: "sr.facts.protected", body: <AutoTerms text={rules.protectedLand} /> },
    { key: "sr.facts.ceiling", body: <AutoTerms text={rules.landCeilingLimit} /> },
    {
      key: "sr.facts.na",
      body: (
        <>
          <p className="font-medium text-slate-800">{rules.naConversionRule.name}</p>
          <p className="mt-1"><AutoTerms text={rules.naConversionRule.summary} /></p>
          <p className="mt-1 text-xs text-muted-foreground">{rules.naConversionRule.authorities.join(" · ")}</p>
          <p className="mt-2.5 text-xs font-semibold uppercase tracking-wide text-brand-600">{t("sr.na.stepsTitle")}</p>
          <ol className="mt-1 space-y-1">
            {(["sr.na.step1", "sr.na.step2", "sr.na.step3", "sr.na.step4", "sr.na.step5"] as const).map((k, i) => (
              <li key={k} className="flex gap-2 text-[13px]">
                <span className="num mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700">{i + 1}</span>
                <span>{fill(t(k), { authority: rules.naConversionRule.authorities[0] ?? t("sr.na.collector"), ror: terms.recordOfRights.short, mut: terms.mutationRecord.short })}</span>
              </li>
            ))}
          </ol>
        </>
      ),
    },
    {
      key: "sr.facts.nri",
      body: (
        <>
          <p><AutoTerms text={rules.nriAndOciRules} /></p>
          <p className="mt-2 rounded-md border border-action-ring bg-action-soft px-2.5 py-2 text-xs leading-relaxed text-action">{t("sr.fema")}</p>
        </>
      ),
    },
    {
      key: "sr.facts.stamp",
      body: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-xs text-muted-foreground">{t("sr.stamp.duty")}</dt>
          <dd>{sd.stampDuty}</dd>
          <dt className="text-xs text-muted-foreground">{t("sr.stamp.reg")}</dt>
          <dd>{sd.registration}</dd>
          <dt className="text-xs text-muted-foreground">{t("sr.stamp.women")}</dt>
          <dd>{sd.womenConcession}</dd>
        </dl>
      ),
    },
    {
      key: "sr.facts.portals",
      body: (
        <ul className="space-y-1">
          {rules.officialPortals.map((p) => (
            <li key={p.name}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 underline underline-offset-2">
                  {p.name} <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : (
                <span className="font-medium text-slate-800">{p.name}</span>
              )}{" "}
              <span className="text-xs text-muted-foreground">— {p.purpose}</span>
            </li>
          ))}
          <li className="text-xs text-muted-foreground">{fill(t("sr.languages"), { langs: rules.primaryLocalLanguages.join(", ") })}</li>
        </ul>
      ),
    },
  ];
  return (
    <div className="mt-3.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
      {items.map((it) => (
        <details key={it.key} open={it.open} className="group px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-brand-800 [&::-webkit-details-marker]:hidden">
            {t(it.key)}
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-1.5 text-sm leading-relaxed text-slate-700">{it.body}</div>
        </details>
      ))}
    </div>
  );
}
