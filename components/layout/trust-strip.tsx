"use client";

import { BadgeCheck, Lock, Scale, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Term } from "@/components/glossary/term";
import { cn } from "@/lib/utils";

export function TrustStrip({ className, variant = "light" }: { className?: string; variant?: "light" | "dark" }) {
  const { t } = useI18n();
  const items = [
    { icon: ShieldCheck, label: t("trust.buyerSide") },
    { icon: Scale, label: <Term id="empanelled-advocate">{t("trust.advocates")}</Term> },
    { icon: Lock, label: <Term id="dpdp">{t("trust.dpdp")}</Term> },
    { icon: BadgeCheck, label: t("trust.rulePacks") },
  ];
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl px-4 py-3 text-sm font-medium",
        variant === "dark" ? "bg-brand-800/60 text-brand-50" : "border bg-card text-brand-700 shadow-card",
        className,
      )}
    >
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-2">
          <it.icon className={cn("size-4", variant === "dark" ? "text-brand-200" : "text-clear")} />
          {it.label}
          {i < items.length - 1 && <span className="ml-4 hidden text-brand-300 md:inline">•</span>}
        </span>
      ))}
    </div>
  );
}
