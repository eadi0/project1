"use client";

import { BookMarked, Wrench } from "lucide-react";
import { SeverityBadge, SEVERITY_VERDICT, VERDICT_STYLE } from "@/components/status/verdict";
import { Term } from "@/components/glossary/term";
import type { Finding } from "@/lib/rule-engine/eligibility";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function FindingCard({ finding }: { finding: Finding }) {
  const { t, L } = useI18n();
  const style = VERDICT_STYLE[SEVERITY_VERDICT[finding.severity]];
  return (
    <div className={cn("rounded-lg border-l-4 border bg-card p-4", style.ring, finding.severity === "BLOCK" ? "border-l-flag" : finding.severity === "ACTION" ? "border-l-action" : "border-l-clear")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold text-brand-800">{L(finding.title)}</p>
        <SeverityBadge severity={finding.severity} />
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">{L(finding.message)}</p>
      {finding.remedy && (
        <p className={cn("mt-3 flex gap-2 rounded-md p-2.5 text-sm", style.bg, style.text)}>
          <Wrench className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">{t("report.remedy")}: </span>
            {L(finding.remedy)}
          </span>
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <BookMarked className="size-3.5" /> {t("report.legalRef")}: {finding.legalRef}
        </span>
        <span className="font-mono text-[10px] text-brand-300">{finding.ruleId}</span>
        {finding.glossary.map((g) => (
          <Term key={g} id={g} className="text-brand-600" />
        ))}
      </div>
    </div>
  );
}
