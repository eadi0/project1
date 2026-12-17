"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronLeft, ChevronsUpDown, CircleHelp, FileText, KeyRound, Loader2, X } from "lucide-react";
import { MobileScreen } from "./mobile-shell";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { evaluateStateEligibility, type BuyerKind, type LandKind, type Purpose } from "@/lib/state-rules/engine";
import { terminologyFor, useStateRulesFile } from "@/lib/state-rules/client";
import { TERM_KEYS, type Verdict } from "@/lib/state-rules/types";
import { useSelectedParcel } from "@/lib/parcel/context";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

const STEPS: { key: "buyer" | "land" | "purpose"; label: DictKey; opts: { v: string; label: DictKey }[] }[] = [
  {
    key: "buyer",
    label: "m.rules.step.buyer",
    opts: [
      { v: "RESIDENT_AGRICULTURIST", label: "m.rules.agri" },
      { v: "RESIDENT_NON_AGRICULTURIST", label: "m.rules.nonAgri" },
      { v: "NRI_OCI", label: "m.rules.nri" },
    ],
  },
  {
    key: "land",
    label: "m.rules.step.land",
    opts: [
      { v: "AGRICULTURAL", label: "m.rules.agriLand" },
      { v: "NON_AGRICULTURAL", label: "m.rules.na" },
      { v: "PROTECTED", label: "m.rules.tribal" },
    ],
  },
  {
    key: "purpose",
    label: "m.rules.step.purpose",
    opts: [
      { v: "FARMING", label: "m.rules.farming" },
      { v: "RESIDENTIAL", label: "m.rules.home" },
      { v: "COMMERCIAL", label: "m.rules.commercial" },
    ],
  },
];

const TONE: Record<Verdict, { fill: string; soft: string; line: string; ink: string; Icon: React.ComponentType<{ className?: string }> }> = {
  PERMITTED: { fill: "#0F5132", soft: "#ECFDF3", line: "#86EFAC", ink: "#0F5132", Icon: Check },
  PERMISSION: { fill: "#D97706", soft: "#FFFBEB", line: "#FCD34D", ink: "#B45309", Icon: KeyRound },
  PROHIBITED: { fill: "#DC2626", soft: "#FEF2F2", line: "#FCA5A5", ink: "#B91C1C", Icon: X },
};

export function MobileRules({ initialState }: { initialState?: number }) {
  const { t } = useI18n();
  const { openTerm } = useGlossary();
  const file = useStateRulesFile();
  const { parcel, ready } = useSelectedParcel();
  const [stateCode, setStateCode] = React.useState<number | null>(initialState ?? null);
  const [a, setA] = React.useState<{ buyer: BuyerKind; land: LandKind; purpose: Purpose }>({ buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "RESIDENTIAL" });
  const [help, setHelp] = React.useState(false);
  const [allDocs, setAllDocs] = React.useState(false);
  const [fullText, setFullText] = React.useState(false);

  // No state in the link → the active plot's state, else Maharashtra.
  React.useEffect(() => {
    if (ready && stateCode == null) setStateCode(parcel?.stateCode ?? 27);
  }, [ready, stateCode, parcel]);

  const rules = file && stateCode != null ? file.states.find((s) => s.stateCode === stateCode) ?? null : null;
  const terms = terminologyFor(rules);
  const result = React.useMemo(() => (rules && file ? evaluateStateEligibility(rules, a, file.general) : null), [rules, file, a]);
  const tone = result ? TONE[result.verdict] : null;
  const summary = result ? result.reasons.find((r) => r.verdict === result.verdict) ?? result.reasons[0] : null;
  const docs = result ? (allDocs ? result.documents : result.documents.slice(0, 4)) : [];
  const states = React.useMemo(() => (file ? [...file.states].sort((x, y) => x.stateName.localeCompare(y.stateName)) : []), [file]);
  const abbr = rules ? rules.rulePack ?? rules.stateName.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("").slice(0, 2) : "";

  return (
    <MobileScreen>
      <header className="flex items-center gap-2.5 px-5 pb-1.5 pt-4">
        <Link href="/m/map" aria-label={t("m.map.back")} className="flex size-11 items-center justify-center rounded-[14px] border border-slate-200 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40">
          <ChevronLeft className="size-5" />
        </Link>
        <h1 className="flex-1 font-display text-xl font-extrabold tracking-tight">{t("m.rules.title")}</h1>
      </header>

      <div className="mx-4 mt-2.5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-[0_6px_16px_-12px_rgba(15,23,42,0.25)]">
        <span className="flex size-[42px] shrink-0 items-center justify-center rounded-xl bg-[#0F5132] font-display text-sm font-extrabold text-white" aria-hidden>
          {abbr || <Loader2 className="size-4 animate-spin" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{rules?.stateName ?? t("m.loading")}</p>
          <p className="truncate text-[12.5px] text-slate-600">
            {rules ? `${terms.recordOfRights.short} & ${terms.mutationRecord.short}` : " "}
          </p>
        </div>
        <label className="relative inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-slate-300 bg-[#F8FAFC] pl-3 pr-2 text-[12.5px] font-semibold focus-within:ring-2 focus-within:ring-[#0F5132]/40">
          {t("m.rules.switch")}
          <ChevronsUpDown className="size-3.5" aria-hidden />
          <select
            value={stateCode ?? ""}
            onChange={(e) => {
              setStateCode(Number(e.target.value));
              setHelp(false);
              setAllDocs(false);
              setFullText(false);
            }}
            aria-label={t("m.rules.pickState")}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {states.map((s) => (
              <option key={s.stateCode} value={s.stateCode}>
                {s.stateName}
                {s.type === "UT" ? " (UT)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {STEPS.map((st, i) => (
        <fieldset key={st.key} className="mx-4 mt-4 min-w-0">
          <legend className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-slate-600">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#0F172A] text-[11px] tracking-normal text-white" aria-hidden>
              {i + 1}
            </span>
            {t(st.label)}
          </legend>
          <div className="flex gap-1 rounded-[14px] bg-[#E9EEF3] p-1" role="radiogroup" aria-label={t(st.label)}>
            {st.opts.map((o) => {
              const on = a[st.key] === o.v;
              return (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setA((s) => ({ ...s, [st.key]: o.v }))}
                  className={cn(
                    "h-10 min-w-0 flex-1 truncate rounded-[10px] px-1.5 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40",
                    on ? "bg-white text-[#0F5132] shadow-[0_2px_6px_-2px_rgba(15,23,42,0.25)]" : "text-slate-700 hover:text-[#0F172A]",
                  )}
                >
                  {t(o.label)}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {result && tone && rules ? (
        <section
          aria-live="polite"
          aria-labelledby="m-verdict"
          className="mx-4 mt-[18px] rounded-[20px] border-[1.5px] p-4 shadow-[0_10px_24px_-16px_rgba(15,23,42,0.35)]"
          style={{ background: tone.soft, borderColor: tone.line, borderLeft: `6px solid ${tone.fill}` }}
        >
          <div className="flex items-center gap-3">
            <span className="flex size-[46px] shrink-0 items-center justify-center rounded-[14px] text-white" style={{ background: tone.fill }} aria-hidden>
              <tone.Icon className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: tone.ink }}>
                {t("m.rules.verdict")} · {rules.stateName}
              </p>
              <h2 id="m-verdict" className="mt-0.5 font-display text-xl font-extrabold leading-tight tracking-tight">
                {t(`sr.verdict.${result.verdict}` as DictKey)}
              </h2>
            </div>
          </div>
          {summary && (
            <>
              <p className={cn("mt-3 text-sm leading-relaxed text-slate-800", !fullText && "line-clamp-4")}>{summary.text}</p>
              {summary.text.length > 220 && (
                <button type="button" onClick={() => setFullText((v) => !v)} aria-expanded={fullText} className="mt-1 text-[13px] font-semibold text-[#0F5132] underline underline-offset-2">
                  {fullText ? t("m.rules.less") : t("m.rules.readMore")}
                </button>
              )}
              {summary.basis && <p className="mt-1 text-xs text-slate-600">{summary.basis}</p>}
            </>
          )}

          {result.permissions.length > 0 && (
            <>
              <h3 className="mt-3.5 text-xs font-bold uppercase tracking-[0.06em] text-slate-600">{t("m.rules.permissions")}</h3>
              <ul className="mt-1.5 space-y-1.5">
                {result.permissions.map((p) => (
                  <li key={p} className="flex gap-2 rounded-[10px] bg-white/75 px-2.5 py-2 text-[13px] leading-snug">
                    <KeyRound className="mt-0.5 size-4 shrink-0 text-[#B45309]" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-3.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-slate-600">{t("m.rules.docs")}</h3>
            <button
              type="button"
              onClick={() => setHelp((v) => !v)}
              aria-expanded={help}
              aria-controls="m-jargon"
              className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0F5132] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40"
            >
              <CircleHelp className="size-[15px]" /> {t("m.rules.jargon")}
            </button>
          </div>
          {help && (
            <div id="m-jargon" role="note" className="mt-2 rounded-xl bg-[#0F172A] p-3 text-[12.5px] leading-relaxed text-slate-200">
              <p className="mb-1.5 font-semibold text-white">{t("m.rules.local").replace("{state}", rules.stateName)}</p>
              <ul className="space-y-1">
                {TERM_KEYS.map((k) => {
                  const term = rules.localTerminology[k];
                  return (
                    <li key={k}>
                      {term.glossaryId ? (
                        <button type="button" onClick={() => openTerm(term.glossaryId)} className="font-semibold text-emerald-300 underline underline-offset-2">
                          {term.short}
                        </button>
                      ) : (
                        <strong className="text-white">{term.short}</strong>
                      )}
                      {term.local && <span lang="und"> ({term.local})</span>} — {term.en}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <ul className="mt-2.5 space-y-1.5">
            {docs.map((d) => (
              <li key={d} className="flex gap-2 rounded-[10px] bg-white/75 px-2.5 py-2 text-[13px] leading-snug">
                <FileText className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
                {d}
              </li>
            ))}
          </ul>
          {result.documents.length > 4 && (
            <button type="button" onClick={() => setAllDocs((v) => !v)} className="mt-2 text-[13px] font-semibold text-[#0F5132] underline underline-offset-2">
              {allDocs ? t("m.rules.fewer") : t("m.rules.allDocs").replace("{n}", String(result.documents.length))}
            </button>
          )}
        </section>
      ) : (
        <p className="mx-4 mt-5 flex items-center gap-2 text-sm text-slate-600" role="status">
          <Loader2 className="size-4 animate-spin" /> {t("m.loading")}
        </p>
      )}

      <p className="mx-5 mt-2.5 text-[11.5px] leading-snug text-slate-600">{t("m.rules.disclaimer")}</p>
      {stateCode != null && (
        <Link href={`/state-rules?state=${stateCode}`} className="mx-5 mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#0F5132] hover:underline">
          {t("m.rules.more")} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </MobileScreen>
  );
}
