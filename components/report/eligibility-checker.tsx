"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Globe2, Loader2, Sprout, UserRound, UserX } from "lucide-react";
import { FindingCard } from "./finding-card";
import { VerdictBanner } from "@/components/status/verdict";
import { api } from "@/lib/api/client";
import type { EligibilityResult } from "@/lib/rule-engine/eligibility";
import { BUYER_PROFILES, type BuyerProfile } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

const ICONS: Record<BuyerProfile, typeof UserRound> = {
  RESIDENT_INDIAN: UserRound,
  NON_FARMER: UserX,
  AGRICULTURIST: Sprout,
  NRI_OCI: Globe2,
};

/** "Can I Buy This?" — interactive buyer eligibility engine backed by /api/eligibility. */
export function EligibilityChecker({ recordId, rulePackVersion }: { recordId: string; rulePackVersion: string }) {
  const { t } = useI18n();
  const [profile, setProfile] = React.useState<BuyerProfile | null>(null);
  const [result, setResult] = React.useState<EligibilityResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const run = React.useCallback(
    async (p: BuyerProfile) => {
      setProfile(p);
      setLoading(true);
      setError(null);
      try {
        setResult(await api<EligibilityResult>("/api/eligibility", { body: { recordId, buyerProfile: p } }));
      } catch (e) {
        setError((e as Error).message);
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    [recordId],
  );

  const buyerFindings = result?.findings.filter((f) => f.buyerSpecific) ?? [];

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Buyer profile" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {BUYER_PROFILES.map((p) => {
          const Icon = ICONS[p];
          const active = profile === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => run(p)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-lg border bg-card p-3 text-left transition hover:border-brand-300",
                active && "border-brand-600 bg-brand-50 ring-1 ring-brand-600",
              )}
            >
              <Icon className={cn("size-5", active ? "text-brand-700" : "text-brand-400")} />
              <span className="text-sm font-semibold text-brand-800">{t(`profile.${p}`)}</span>
              <span className="text-xs leading-snug text-muted-foreground">{t(`profile.${p}.desc`)}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {loading && (
          <motion.p key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Evaluating {rulePackVersion} rule pack…
          </motion.p>
        )}
        {error && !loading && (
          <motion.p key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-md bg-flag-soft p-3 text-sm text-flag">
            {error}
          </motion.p>
        )}
        {result && !loading && (
          <motion.div key={result.buyerProfile} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            <VerdictBanner
              verdict={result.canBuy ? (result.verdict === "RED_FLAG" ? "NEEDS_ACTION" : result.verdict) : "RED_FLAG"}
              title={result.canBuy ? t("report.canBuy.yes") : t("report.canBuy.no")}
            >
              <p className="mt-2 text-xs text-muted-foreground">
                {result.counts.BLOCK} red flag · {result.counts.ACTION} action · {result.counts.PASS} clear — rule pack {result.stateCode} v{result.rulePackVersion}
              </p>
            </VerdictBanner>
            {buyerFindings.map((f) => (
              <FindingCard key={f.ruleId} finding={f} />
            ))}
            {result.canBuy && result.verdict === "RED_FLAG" && (
              <p className="rounded-md border border-flag-ring bg-flag-soft p-3 text-sm text-flag">
                You are eligible as a buyer, but the property itself has red flags (see Property checks). Do not pay a token until they are cured.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
