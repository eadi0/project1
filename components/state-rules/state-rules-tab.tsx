"use client";

import * as React from "react";
import { CheckSquare, Loader2 } from "lucide-react";
import { useStateRules, terminologyFor } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import { BuyerEligibilityChecker } from "./buyer-eligibility-checker";
import { LocalComplianceCard } from "./local-compliance-card";
import { LocalTermLabel, fill } from "./ui";

/** Report workspace tab: state document checklist (local record names), eligibility checker, rulebook. */
export function StateRulesTab({ stateCode, extraDocs = [] }: { stateCode: number | undefined; extraDocs?: string[] }) {
  const { t } = useI18n();
  const { rules, file } = useStateRules(stateCode);
  if (!rules || !file) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> {t("loc.loading")}
      </p>
    );
  }
  const terms = terminologyFor(rules);
  const T = rules.localTerminology;
  const docs: { term?: keyof typeof T; text: string }[] = [
    { term: "recordOfRights", text: "current, digitally signed copy downloaded by you, every owner named" },
    { term: "mutationRecord", text: "every entry for 30 years, none pending or rejected" },
    { term: "cadastralMap", text: `matches the ${T.parcelNumber.short} boundary on the ground` },
    { text: "Encumbrance Certificate / registry search, 30 years" },
    { text: `${rules.naConversionRule.name} order, if the land is to be built on` },
    ...extraDocs.map((text) => ({ text })),
  ];
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-lg font-bold text-brand-900">
            <CheckSquare className="size-5 text-brand-600" aria-hidden />
            {t("sr.verify").replace("{ror}", terms.recordOfRights.short).replace("{mut}", terms.mutationRecord.short)}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{fill(t("sr.docChecklistBlurb"), { state: rules.stateName })}</p>
          <ol className="mt-3 space-y-2">
            {docs.map((d, i) => (
              <li key={i} className="flex gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-sm">
                <span className="num grid size-5 shrink-0 place-items-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-800">{i + 1}</span>
                <span className="text-slate-700">
                  {d.term && (
                    <>
                      <LocalTermLabel term={T[d.term]} script="en" className="font-semibold text-brand-800" />
                      {T[d.term].local && <span className="ml-1 text-xs text-muted-foreground">({T[d.term].local})</span>} —{" "}
                    </>
                  )}
                  {d.text}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
          <h3 className="mb-3 text-lg font-bold text-brand-900">{fill(t("sr.drawerTitle"), { state: rules.stateName })}</h3>
          <BuyerEligibilityChecker rules={rules} general={file.general} idPrefix="ws-elig" />
        </section>
      </div>
      <LocalComplianceCard rules={rules} disclaimer={file.disclaimer} guideHref={`/state-rules?state=${rules.stateCode}`} />
    </div>
  );
}
