"use client";

import * as React from "react";
import { AlertOctagon, CheckCircle2, ShieldAlert } from "lucide-react";
import { Term } from "@/components/glossary/term";
import type { LocalTerm, RestrictionStatus, Verdict } from "@/lib/state-rules/types";
import { cn } from "@/lib/utils";

export const VERDICT_STYLE: Record<Verdict, { box: string; chip: string; icon: typeof CheckCircle2 }> = {
  PERMITTED: { box: "border-clear-ring bg-clear-soft text-clear", chip: "bg-clear text-white", icon: CheckCircle2 },
  PERMISSION: { box: "border-action-ring bg-action-soft text-action", chip: "bg-action text-white", icon: ShieldAlert },
  PROHIBITED: { box: "border-flag-ring bg-flag-soft text-flag", chip: "bg-flag text-white", icon: AlertOctagon },
};

export const STATUS_STYLE: Record<RestrictionStatus, string> = {
  OPEN: "border-clear-ring bg-clear-soft text-clear",
  OPEN_WITH_CONDITIONS: "border-action-ring bg-action-soft text-action",
  RESTRICTED: "border-action-ring bg-action-soft text-action",
  TRIBAL_OR_HILL_PROTECTED: "border-flag-ring bg-flag-soft text-flag",
};

/** A revenue term in English or the state's own script, with the glossary tooltip when one exists. */
export function LocalTermLabel({ term, script, className }: { term: LocalTerm; script: "en" | "local"; className?: string }) {
  const text = script === "local" && term.local ? term.local : term.en;
  const lang = script === "local" && term.local ? "und" : undefined;
  const body = (
    <span lang={lang} className={className}>
      {text}
    </span>
  );
  return term.glossaryId ? <Term id={term.glossaryId}>{body}</Term> : body;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-inset ring-slate-200", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === o.value && "bg-white text-brand-800 shadow-sm",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
