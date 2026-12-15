import type { Localized } from "@/lib/types/domain";
import type { StateTerminology } from "./client";

/**
 * Rewrites the generic wording of the advocate checklist ("Record of Rights",
 * "7/12 / RTC", "Mutation register"…) into the selected state's own record names.
 */
export function localiseChecklistText(text: string, term: StateTerminology): string {
  if (!term.isLocal) return text;
  const ror = term.recordOfRights.short;
  const mut = term.mutationRecord.short;
  return text
    .replace(/\b7\/12 or RTC\b/g, ror)
    .replace(/\b7\/12 \/ RTC\b/g, ror)
    .replace(/\bFerfar \/ MR register\b/g, `${mut} register`)
    .replace(/\bFerfar or MR\b/g, mut)
    .replace(/\bMutation register\b/g, `${mut} register`)
    .replace(/\b7\/12 tenure column\b/g, `${ror} tenure column`)
    .replace(/\bRecord of Rights\b/g, ror);
}

export function localiseChecklistLabel(label: Localized, term: StateTerminology): Localized {
  return { ...label, en: localiseChecklistText(label.en, term) };
}
