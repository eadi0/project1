import { z } from "zod";

/**
 * State Land Rules — one entry per State / UT, keyed by its LGD state code.
 * Source of truth: data/state-land-rules.json (validated by `npm run test:rules`).
 */

export const Verdict = z.enum(["PERMITTED", "PERMISSION", "PROHIBITED"]);
export type Verdict = z.infer<typeof Verdict>;

export const RestrictionStatus = z.enum(["RESTRICTED", "OPEN_WITH_CONDITIONS", "OPEN", "TRIBAL_OR_HILL_PROTECTED"]);
export type RestrictionStatus = z.infer<typeof RestrictionStatus>;

export const LocalTerm = z.object({
  /** Full English label, e.g. "7/12 Extract (Satbara) & 8A". */
  en: z.string().min(1),
  /** Compact label for buttons and headings, e.g. "7/12 Satbara". */
  short: z.string().min(1),
  /** The same term in the state's own script, when known. */
  local: z.string().min(1).optional(),
  /** Glossary entry that explains it (lib/data/glossary.ts). */
  glossaryId: z.string().optional(),
});
export type LocalTerm = z.infer<typeof LocalTerm>;

export const TERM_KEYS = ["recordOfRights", "mutationRecord", "cadastralMap", "subDivisionUnit", "parcelNumber"] as const;
export type TermKey = (typeof TERM_KEYS)[number];

export const StateLandRules = z.object({
  stateCode: z.number().int().positive(),
  stateName: z.string(),
  localName: z.string().optional(),
  type: z.enum(["STATE", "UT"]),
  /** DETAILED = full rulebook (and a record-level rule pack); SUMMARY = statutory summary. */
  coverage: z.enum(["DETAILED", "SUMMARY"]),
  /** Rule-pack code used by the record-level engine, when one exists. */
  rulePack: z.string().optional(),
  lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  governingActs: z.array(z.object({ name: z.string(), note: z.string().optional() })).min(1),
  agriculturistRestriction: z.object({
    status: RestrictionStatus,
    summary: z.string().min(40),
    whoCanBuy: z.object({ agriculturist: Verdict, nonAgriculturist: Verdict, company: Verdict }),
    permissionRoute: z.string().optional(),
  }),
  nonAgriculturalPlots: z.object({ residentIndian: Verdict, nriOci: Verdict, company: Verdict, note: z.string() }),
  protectedLand: z.string(),
  landCeilingLimit: z.string(),
  naConversionRule: z.object({ name: z.string(), summary: z.string(), authorities: z.array(z.string()).min(1) }),
  nriAndOciRules: z.string(),
  localTerminology: z.object(Object.fromEntries(TERM_KEYS.map((k) => [k, LocalTerm])) as Record<TermKey, typeof LocalTerm>),
  stampDutyAndRegistration: z.object({ stampDuty: z.string(), registration: z.string(), womenConcession: z.string() }),
  primaryLocalLanguages: z.array(z.string()).min(1),
  officialPortals: z.array(z.object({ name: z.string(), purpose: z.string(), url: z.string().url().startsWith("https://").optional() })).min(1),
  redFlags: z.array(z.string()),
});
export type StateLandRules = z.infer<typeof StateLandRules>;

export const StateLandRulesFile = z.object({
  $schema: z.string().optional(),
  version: z.string(),
  lastReviewed: z.string(),
  reviewedBy: z.string(),
  disclaimer: z.string(),
  general: z.object({ rera: z.string(), tds: z.string(), benami: z.string() }),
  states: z.array(StateLandRules),
});
export type StateLandRulesFile = z.infer<typeof StateLandRulesFile>;
