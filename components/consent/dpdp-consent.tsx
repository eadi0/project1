"use client";

import * as React from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Term } from "@/components/glossary/term";
import { CONSENT_NOTICE_VERSION, CONSENT_PURPOSES, REQUIRED_CONSENT_IDS } from "@/lib/data/consent";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export type ConsentState = Record<string, boolean>;

export function emptyConsent(): ConsentState {
  return Object.fromEntries(CONSENT_PURPOSES.map((p) => [p.id, false]));
}
export function consentIsValid(c: ConsentState) {
  return REQUIRED_CONSENT_IDS.every((id) => c[id]);
}
export function consentPayload(c: ConsentState) {
  return {
    purposes: CONSENT_PURPOSES.filter((p) => c[p.id]).map((p) => p.id),
    declined: CONSENT_PURPOSES.filter((p) => !c[p.id]).map((p) => p.id),
  };
}

/**
 * DPDP Act 2023 notice + itemised, unbundled consent checkboxes.
 * Nothing is pre-ticked; each required purpose must be affirmatively selected.
 */
export function DpdpConsent({ value, onChange, className }: { value: ConsentState; onChange: (v: ConsentState) => void; className?: string }) {
  const { t, L } = useI18n();
  const [showNotice, setShowNotice] = React.useState(false);
  return (
    <fieldset className={cn("rounded-xl border-2 border-brand-200 bg-brand-50/50 p-4", className)}>
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-brand-700">
        <Lock className="size-4" /> <Term id="dpdp">{t("consent.title")}</Term>
      </legend>
      <p className="text-xs text-muted-foreground">{t("consent.subtitle")}</p>
      <div className="mt-3 space-y-3">
        {CONSENT_PURPOSES.map((p) => (
          <div key={p.id} className="flex items-start gap-3">
            <Checkbox
              id={`consent-${p.id}`}
              checked={value[p.id] ?? false}
              onCheckedChange={(v) => onChange({ ...value, [p.id]: v === true })}
              className="mt-0.5"
              aria-required={p.required}
            />
            <label htmlFor={`consent-${p.id}`} className="cursor-pointer text-sm leading-snug text-foreground/85">
              {L(p.label)} {p.required && <span className="text-flag" aria-label="required">*</span>}
            </label>
          </div>
        ))}
      </div>
      <button type="button" className="mt-3 text-xs font-medium text-brand-600 underline underline-offset-2" onClick={() => setShowNotice((s) => !s)}>
        {showNotice ? "Hide" : "Read"} the full privacy notice ({CONSENT_NOTICE_VERSION})
      </button>
      {showNotice && (
        <div className="mt-2 space-y-1.5 rounded-md bg-card p-3 text-xs leading-relaxed text-muted-foreground">
          <p><strong className="text-brand-700">Data Fiduciary:</strong> ZameenCheck Technologies Pvt. Ltd.</p>
          <p><strong className="text-brand-700">Personal data:</strong> name, mobile, email, ID proof (Aadhaar masked / PAN), property documents you upload.</p>
          <p><strong className="text-brand-700">Purposes:</strong> title verification, sharing with the assigned empanelled advocate & surveyor, order updates. No sale of data, no profiling, no advertising.</p>
          <p><strong className="text-brand-700">Retention:</strong> 3 years after order closure, or longer only where law requires; then erased.</p>
          <p><strong className="text-brand-700">Your rights (Sec. 11–14):</strong> access summary, correction, erasure, grievance redressal, nominate a person. Withdraw consent any time from the Deal Tracker — as easily as you gave it.</p>
          <p><strong className="text-brand-700">Grievances:</strong> dpo@zameencheck.in · then the Data Protection Board of India.</p>
        </div>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="size-3.5 text-clear" /> Encrypted in transit and at rest · stored in India · fields marked * are required.
      </p>
    </fieldset>
  );
}
