"use client";

import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";
import type { Severity, Verdict } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export const VERDICT_STYLE: Record<Verdict, { variant: "clear" | "action" | "flag"; icon: typeof CheckCircle2; ring: string; bg: string; text: string }> = {
  CLEAR: { variant: "clear", icon: CheckCircle2, ring: "border-clear-ring", bg: "bg-clear-soft", text: "text-clear" },
  NEEDS_ACTION: { variant: "action", icon: AlertTriangle, ring: "border-action-ring", bg: "bg-action-soft", text: "text-action" },
  RED_FLAG: { variant: "flag", icon: AlertOctagon, ring: "border-flag-ring", bg: "bg-flag-soft", text: "text-flag" },
};

export const SEVERITY_VERDICT: Record<Severity, Verdict> = { PASS: "CLEAR", ACTION: "NEEDS_ACTION", BLOCK: "RED_FLAG" };

export function VerdictBadge({ verdict, className, short = false }: { verdict: Verdict; className?: string; short?: boolean }) {
  const { t } = useI18n();
  const s = VERDICT_STYLE[verdict];
  const label = short && verdict === "RED_FLAG" ? t("severity.BLOCK") : t(`verdict.${verdict}`);
  return (
    <Badge variant={s.variant} className={className}>
      <s.icon /> {label}
    </Badge>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const { t } = useI18n();
  const s = VERDICT_STYLE[SEVERITY_VERDICT[severity]];
  return (
    <Badge variant={s.variant} className={className}>
      <s.icon /> {t(`severity.${severity}`)}
    </Badge>
  );
}

/** Large traffic-light banner. */
export function VerdictBanner({ verdict, title, children }: { verdict: Verdict; title?: string; children?: React.ReactNode }) {
  const { t } = useI18n();
  const s = VERDICT_STYLE[verdict];
  return (
    <motion.div
      key={verdict}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex items-start gap-4 rounded-xl border-2 p-4 sm:p-5", s.ring, s.bg)}
      role="status"
    >
      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm", s.text)}>
        <s.icon className="size-6" />
      </div>
      <div className="min-w-0">
        <p className={cn("text-lg font-bold leading-tight", s.text)}>{title ?? t(`verdict.${verdict}`)}</p>
        <p className="mt-0.5 text-sm text-foreground/75">{t(`verdict.${verdict}.sub`)}</p>
        {children}
      </div>
    </motion.div>
  );
}
