import { RulePackSchema, type RulePack } from "@/lib/rule-engine/schema";
import type { Localized } from "@/lib/types/domain";
import maharashtra from "./maharashtra.json";
import karnataka from "./karnataka.json";

/**
 * State Rule Pack registry.
 * ─────────────────────────
 * To plug in a new state:
 *   1. Create lib/rule-packs/<state>.json validating against RulePackSchema
 *      (run `npm run test:rules` to validate every pack).
 *   2. Add it to SOURCES below and remove it from UPCOMING_STATES.
 * Every screen (lookup, eligibility, calculator, partner checklist) reads from
 * this registry, so no UI code changes are needed.
 */
const SOURCES: unknown[] = [maharashtra, karnataka];

function load(): Map<string, RulePack> {
  const map = new Map<string, RulePack>();
  for (const raw of SOURCES) {
    const parsed = RulePackSchema.safeParse(raw);
    if (!parsed.success) {
      const code = (raw as { stateCode?: string })?.stateCode ?? "??";
      throw new Error(`Invalid rule pack ${code}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    }
    map.set(parsed.data.stateCode, parsed.data);
  }
  return map;
}

const PACKS = load();

export function getRulePack(stateCode: string): RulePack | undefined {
  return PACKS.get(stateCode.toUpperCase());
}

export function listRulePacks(): RulePack[] {
  return Array.from(PACKS.values());
}

export interface UpcomingState {
  stateCode: string;
  name: Localized;
  eta: string;
}

/** Shown as "coming soon" in state pickers. */
export const UPCOMING_STATES: UpcomingState[] = [
  { stateCode: "UP", name: { en: "Uttar Pradesh", mr: "उत्तर प्रदेश", hi: "उत्तर प्रदेश" }, eta: "Q1 2027" },
  { stateCode: "TG", name: { en: "Telangana", mr: "तेलंगणा", hi: "तेलंगाना" }, eta: "Q1 2027" },
  { stateCode: "TN", name: { en: "Tamil Nadu", mr: "तमिळनाडू", hi: "तमिलनाडु" }, eta: "Q2 2027" },
  { stateCode: "GJ", name: { en: "Gujarat", mr: "गुजरात", hi: "गुजरात" }, eta: "Q2 2027" },
];

/** Lightweight summary safe to send to the client. */
export function rulePackSummaries() {
  return listRulePacks().map((p) => ({
    stateCode: p.stateCode,
    stateName: p.stateName,
    version: p.version,
    effectiveFrom: p.effectiveFrom,
    lastReviewed: p.lastReviewed,
    launchCities: p.launchCities,
    terminology: p.terminology,
    genderConcession: p.stampDuty.genderConcession,
    zones: p.zones.map((z) => ({ id: z.id, name: z.name, district: z.district, city: z.city, isRural: z.isRural, localBody: z.localBody })),
    localAreaUnits: p.localAreaUnits,
    ruleCount: p.rules.length,
    disclaimers: p.disclaimers,
  }));
}
export type RulePackSummary = ReturnType<typeof rulePackSummaries>[number];
