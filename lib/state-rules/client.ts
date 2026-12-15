"use client";

import * as React from "react";
import type { LocalTerm, StateLandRules, StateLandRulesFile, TermKey } from "./types";

/**
 * Browser access to the State Land Rules dataset. The JSON is split into its own
 * chunk and fetched the first time any component asks for a state.
 */
let filePromise: Promise<StateLandRulesFile> | null = null;
export function loadStateRulesFile(): Promise<StateLandRulesFile> {
  filePromise ??= import("@/data/state-land-rules.json").then((m) => m.default as unknown as StateLandRulesFile);
  filePromise.catch(() => (filePromise = null));
  return filePromise;
}

export function useStateRulesFile(): StateLandRulesFile | null {
  const [file, setFile] = React.useState<StateLandRulesFile | null>(null);
  React.useEffect(() => {
    let live = true;
    loadStateRulesFile().then((f) => live && setFile(f));
    return () => {
      live = false;
    };
  }, []);
  return file;
}

export function useStateRules(stateCode: number | null | undefined): { rules: StateLandRules | null; file: StateLandRulesFile | null } {
  const file = useStateRulesFile();
  const rules = React.useMemo(() => (file && stateCode != null ? file.states.find((s) => s.stateCode === stateCode) ?? null : null), [file, stateCode]);
  return { rules, file };
}

/* ───────────── terminology adapter ───────────── */

/** Labels used when no state is selected (or before the dataset loads). */
export const GENERIC_TERMS: Record<TermKey, LocalTerm> = {
  recordOfRights: { en: "Land Record (Record of Rights)", short: "Land Record" },
  mutationRecord: { en: "Mutation Record", short: "Mutation" },
  cadastralMap: { en: "Cadastral / Survey Map", short: "Survey Map" },
  subDivisionUnit: { en: "Sub-District", short: "Sub-District" },
  parcelNumber: { en: "Survey / Khasra No.", short: "Survey No." },
};

export interface StateTerminology {
  stateCode: number | null;
  /** True once the selected state's own terms are in use. */
  isLocal: boolean;
  recordOfRights: LocalTerm;
  mutationRecord: LocalTerm;
  cadastralMap: LocalTerm;
  subDivisionUnit: LocalTerm;
  parcelNumber: LocalTerm;
  /** e.g. "Verify 7/12 Satbara & Ferfar" (MH) · "Verify RTC (Pahani) & MR" (KA) · "Verify Land Record" (none). */
  verifyLabel: string;
  /** Show a term in English or in the state's script (falls back to English). */
  label: (key: TermKey, form?: "en" | "short" | "local") => string;
  primaryLocalLanguage: string | null;
}

export function terminologyFor(rules: StateLandRules | null | undefined): StateTerminology {
  const t = rules?.localTerminology ?? GENERIC_TERMS;
  const local = rules?.primaryLocalLanguages.find((l) => l !== "English") ?? null;
  return {
    stateCode: rules?.stateCode ?? null,
    isLocal: !!rules,
    ...t,
    verifyLabel: rules ? `Verify ${t.recordOfRights.short} & ${t.mutationRecord.short}` : "Verify Land Record",
    label: (key, form = "en") => (form === "local" ? t[key].local ?? t[key].en : t[key][form]),
    primaryLocalLanguage: local,
  };
}

/** Dynamic terminology for the selected state: generic until the state's dataset entry is available. */
export function useStateTerminology(stateCode: number | null | undefined): StateTerminology {
  const { rules } = useStateRules(stateCode);
  return React.useMemo(() => terminologyFor(rules), [rules]);
}
