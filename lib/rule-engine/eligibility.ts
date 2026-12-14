import type { BuyerProfile, LandRecord, Localized, Severity, Verdict } from "@/lib/types/domain";
import type { RuleCategory, RulePack } from "./schema";
import { resolveFacts } from "./facts";
import { evaluateCondition } from "./conditions";

export interface Finding {
  ruleId: string;
  category: RuleCategory;
  severity: Severity;
  title: Localized;
  /** Short risk label for compact UI (falls back to title). */
  badge: Localized;
  message: Localized;
  remedy?: Localized;
  legalRef: string;
  glossary: string[];
  /** true when the rule is specific to the chosen buyer profile */
  buyerSpecific: boolean;
}

export interface EligibilityResult {
  recordId: string;
  stateCode: string;
  rulePackVersion: string;
  buyerProfile: BuyerProfile | null;
  verdict: Verdict;
  /** Can the selected buyer legally buy this land at all? null when no profile chosen. */
  canBuy: boolean | null;
  findings: Finding[];
  counts: Record<Severity, number>;
  evaluatedAt: string;
}

const SEVERITY_RANK: Record<Severity, number> = { PASS: 0, ACTION: 1, BLOCK: 2 };

export function severityToVerdict(severity: Severity): Verdict {
  return severity === "BLOCK" ? "RED_FLAG" : severity === "ACTION" ? "NEEDS_ACTION" : "CLEAR";
}

/**
 * Run every rule in the State Rule Pack against a land record.
 * - Property-level rules (no buyerProfiles) always run.
 * - Buyer rules run only for the selected profile.
 */
export function evaluateEligibility(record: LandRecord, pack: RulePack, buyerProfile: BuyerProfile | null): EligibilityResult {
  const facts = resolveFacts(record, pack, buyerProfile);
  const findings: Finding[] = [];

  for (const rule of pack.rules) {
    if (rule.buyerProfiles) {
      if (!buyerProfile || !rule.buyerProfiles.includes(buyerProfile)) continue;
    }
    if (!evaluateCondition(rule.when, facts)) continue;
    findings.push({
      ruleId: rule.id,
      category: rule.category,
      severity: rule.severity,
      title: rule.title,
      badge: rule.badge ?? rule.title,
      message: rule.message,
      remedy: rule.remedy,
      legalRef: rule.legalRef,
      glossary: rule.glossary ?? [],
      buyerSpecific: Boolean(rule.buyerProfiles),
    });
  }

  findings.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || a.ruleId.localeCompare(b.ruleId));

  const counts: Record<Severity, number> = { PASS: 0, ACTION: 0, BLOCK: 0 };
  for (const f of findings) counts[f.severity]++;

  const worst: Severity = counts.BLOCK > 0 ? "BLOCK" : counts.ACTION > 0 ? "ACTION" : "PASS";
  const buyerBlocks = findings.some((f) => f.buyerSpecific && f.severity === "BLOCK");

  return {
    recordId: record.id,
    stateCode: pack.stateCode,
    rulePackVersion: pack.version,
    buyerProfile,
    verdict: severityToVerdict(worst),
    canBuy: buyerProfile ? !buyerBlocks : null,
    findings,
    counts,
    evaluatedAt: new Date().toISOString(),
  };
}
