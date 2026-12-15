import { z } from "zod";
import { BUYER_PROFILES } from "@/lib/types/domain";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  STATE RULE PACK SCHEMA  (schemaVersion 1.x)
 * ─────────────────────────────────────────────────────────────────────────────
 *  A Rule Pack is a single JSON document that describes everything that varies
 *  between Indian states: terminology, stamp-duty zones & slabs, registration
 *  fees, concessions, fragmentation limits and the declarative eligibility /
 *  red-flag rules evaluated by the rule engine.
 *
 *  To launch a new state (UP, Telangana, Tamil Nadu, Gujarat…) add a JSON file
 *  that validates against `RulePackSchema` and register it in
 *  lib/rule-packs/registry.ts. No UI code changes are required.
 */

export const LocalizedSchema = z.object({
  en: z.string().min(1),
  mr: z.string().optional(),
  hi: z.string().optional(),
  kn: z.string().optional(),
});

/** Facts the engine can resolve from a LandRecord + buyer context. */
export const FACT_NAMES = [
  "buyer.profile",
  "land.class",
  "land.planningZone",
  "land.tenure",
  "land.cultivation",
  "land.areaSqm",
  "land.khataType",
  "land.isGrantedSCSTLand",
  "land.acquisitionNotified",
  "land.layoutApproved",
  "land.reraRegistered",
  "land.mapMatch",
  "land.encumbranceCount",
  "land.bankChargeCount",
  "land.courtAttachmentCount",
  "land.pendingMutationCount",
  "land.pendingLitigationCount",
  "land.ownerCount",
  "land.belowStandardArea",
  "land.zoneIsRural",
  "land.titleChainGaps",
] as const;
export type FactName = (typeof FACT_NAMES)[number];

export const OPERATORS = ["eq", "neq", "in", "nin", "lt", "lte", "gt", "gte", "isTrue", "isFalse", "isNull"] as const;
export type Operator = (typeof OPERATORS)[number];

export type Primitive = string | number | boolean | null;
export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { fact: FactName; op: Operator; value?: Primitive | Primitive[] };

const PrimitiveSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ all: z.array(ConditionSchema).min(1) }),
    z.object({ any: z.array(ConditionSchema).min(1) }),
    z.object({ not: ConditionSchema }),
    z.object({
      fact: z.enum(FACT_NAMES),
      op: z.enum(OPERATORS),
      value: z.union([PrimitiveSchema, z.array(PrimitiveSchema)]).optional(),
    }),
  ]),
);

export const RuleCategorySchema = z.enum(["BUYER_ELIGIBILITY", "LAND_USE", "TENURE", "TITLE", "SURVEY", "APPROVALS"]);

export const EligibilityRuleSchema = z.object({
  id: z.string().regex(/^[A-Z]{2}-[A-Z0-9-]+$/, "Rule ids look like MH-NRI-AGRI-001"),
  category: RuleCategorySchema,
  /** Restrict to these buyer profiles. Omit for property-level rules that apply to every buyer. */
  buyerProfiles: z.array(z.enum(BUYER_PROFILES)).optional(),
  when: ConditionSchema,
  severity: z.enum(["PASS", "ACTION", "BLOCK"]),
  title: LocalizedSchema,
  /** Short (≤ 28 chars) risk label for compact UI such as plot cards, e.g. "Missing Co-Heir Alert". Falls back to title. */
  badge: LocalizedSchema.optional(),
  message: LocalizedSchema,
  remedy: LocalizedSchema.optional(),
  legalRef: z.string(),
  /** Glossary term ids to surface next to this finding. */
  glossary: z.array(z.string()).optional(),
});

export const SlabSchema = z.object({
  /** Upper bound of dutiable value (inclusive) in ₹; null = no upper bound. */
  upTo: z.number().positive().nullable(),
  ratePct: z.number().min(0).max(20),
});

export const SurchargeSchema = z.object({
  id: z.string(),
  label: LocalizedSchema,
  /** DUTIABLE_VALUE → % of market value; STAMP_DUTY → % of the computed stamp duty. */
  basis: z.enum(["DUTIABLE_VALUE", "STAMP_DUTY"]),
  ratePct: z.number().min(0).max(100),
});

export const ZoneSchema = z.object({
  id: z.string(),
  name: LocalizedSchema,
  district: z.string(),
  city: z.string(),
  localBody: z.enum(["MUNICIPAL_CORPORATION", "MUNICIPAL_COUNCIL", "GRAM_PANCHAYAT", "PLANNING_AUTHORITY"]),
  isRural: z.boolean(),
  stampDutySlabs: z.array(SlabSchema).min(1),
  surcharges: z.array(SurchargeSchema),
});

export const RulePackSchema = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.string().regex(/^1\.\d+$/),
  stateCode: z.string().length(2),
  stateName: LocalizedSchema,
  version: z.string(),
  effectiveFrom: z.string(),
  lastReviewed: z.string(),
  reviewedBy: z.string(),
  launchCities: z.array(z.string()),
  terminology: z.object({
    recordOfRights: LocalizedSchema, // 7/12 Extract, RTC (Pahani)…
    mutation: LocalizedSchema, // Ferfar, Mutation Register…
    surveyNumberLabel: LocalizedSchema, // Gat No., Sy. No.
    circleRate: LocalizedSchema, // Ready Reckoner, Guidance Value
    encumbranceSource: z.string(),
    landRecordsPortal: z.string(),
    registrationPortal: z.string(),
    municipalRecord: LocalizedSchema, // Property card, Khata
  }),
  stampDuty: z.object({
    basis: z.literal("HIGHER_OF_CONSIDERATION_AND_CIRCLE_RATE"),
    genderConcession: z.object({
      femaleSoleRebatePct: z.number().min(0),
      jointWithFemaleRebatePct: z.number().min(0),
      note: LocalizedSchema,
    }),
    registrationFee: z.object({
      ratePct: z.number().min(0),
      cap: z.number().positive().nullable(),
      min: z.number().min(0),
    }),
    documentHandlingCharges: z.number().min(0),
    mutationFee: z.number().min(0),
  }),
  zones: z.array(ZoneSchema).min(1),
  fragmentation: z.object({
    enabled: z.boolean(),
    actName: z.string(),
    standardAreaSqm: z.object({ DRY: z.number().positive(), IRRIGATED: z.number().positive() }),
    note: LocalizedSchema,
  }),
  localAreaUnits: z.array(z.object({ code: z.string(), label: LocalizedSchema, sqm: z.number().positive() })),
  rules: z.array(EligibilityRuleSchema).min(1),
  disclaimers: z.array(LocalizedSchema),
});

export type RulePack = z.infer<typeof RulePackSchema>;
export type EligibilityRule = z.infer<typeof EligibilityRuleSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type RuleCategory = z.infer<typeof RuleCategorySchema>;
