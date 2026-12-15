/**
 * Server / build-time access to the full dataset. Client components should use
 * the lazy loader in ./client.ts so the 36-state file stays out of the main bundle.
 */
import raw from "@/data/state-land-rules.json";
import { StateLandRulesFile, type StateLandRules } from "./types";

export * from "./types";
export * from "./engine";

const FILE = raw as unknown as StateLandRulesFile;
const BY_CODE = new Map(FILE.states.map((s) => [s.stateCode, s]));

export const stateRulesFile = () => FILE;
export const getStateRules = (code: number | null | undefined): StateLandRules | undefined => (code == null ? undefined : BY_CODE.get(code));
export const listStateRules = () => FILE.states;
/** LGD code for a rule-pack code ("MH" → 27). */
export const lgdCodeForRulePack = (pack: string) => FILE.states.find((s) => s.rulePack === pack.toUpperCase())?.stateCode;

/** Strict parse for tests / CI. */
export const validateStateRules = (data: unknown) => StateLandRulesFile.safeParse(data);
