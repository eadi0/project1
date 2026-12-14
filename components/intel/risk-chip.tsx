"use client";

import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Localized, Verdict } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";

const STYLE: Record<Verdict, { cls: string; dot: string; icon: typeof CheckCircle2 }> = {
  CLEAR: { cls: "border-clear-ring bg-clear-soft text-clear", dot: "bg-clear", icon: CheckCircle2 },
  NEEDS_ACTION: { cls: "border-action-ring bg-action-soft text-action", dot: "bg-amber-500", icon: AlertTriangle },
  RED_FLAG: { cls: "border-flag-ring bg-flag-soft text-flag", dot: "bg-flag", icon: AlertOctagon },
};

/** Traffic-light chip with a short, localized risk label. */
export function RiskChip({
  verdict,
  label,
  size = "md",
  pulse = false,
  className,
}: {
  verdict: Verdict;
  label: Localized | string;
  size?: "sm" | "md";
  pulse?: boolean;
  className?: string;
}) {
  const { L } = useI18n();
  const s = STYLE[verdict];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border font-semibold leading-none",
        size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
        s.cls,
        className,
      )}
    >
      <span className="relative flex size-3.5 shrink-0 items-center justify-center">
        {pulse && verdict !== "CLEAR" && <span className={cn("absolute inset-0 rounded-full animate-pulse-ring", s.dot)} />}
        <Icon className="relative size-3.5" />
      </span>
      <span className="truncate">{typeof label === "string" ? label : L(label)}</span>
    </span>
  );
}
