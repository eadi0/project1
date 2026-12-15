/**
 * Pan-India LGD location hierarchy — shared types, labels and launch hubs.
 * Data lives in static shards under /data/locations (see scripts/seed-lgd-locations.ts).
 */

/** What the cascading selector hands to the verification flow. Codes are official LGD codes. */
export interface LocationSelection {
  stateCode: number;
  stateName: string;
  districtCode: number;
  districtName: string;
  subDistrictCode: number | null;
  subDistrictName: string;
  villageCode: number | null;
  villageName: string;
  surveyNumber: string;
}

export interface StateEntry {
  c: number;
  n: string;
  /** Name in the state's own script, when LGD has it. */
  l?: string;
  ut: boolean;
  /** Number of districts. */
  d: number;
}
/** [code, name, childCount] */
export type AreaEntry = [number, string, number];
/** [code, name] */
export type VillageEntry = [number, string];

export interface LocationMeta {
  version: number;
  source: { kind: string; name: string; url: string; observedOn: string | null; licence: string };
  counts: { states: number; districts: number; subDistricts: number; villages: number; villageShards: number };
}

/* ───────────── launch hubs + coverage ───────────── */

export const STATE_MH = 27;
export const STATE_KA = 29;

/** Priority launch hubs — LGD codes verified against the 2026-12-08 snapshot. */
export const QUICK_HUBS = [
  { key: "pune", stateCode: STATE_MH, stateName: "Maharashtra", districtCode: 490, districtName: "Pune", short: "Pune, MH" },
  { key: "blr-urban", stateCode: STATE_KA, stateName: "Karnataka", districtCode: 525, districtName: "Bengaluru Urban", short: "Bengaluru Urban, KA" },
  { key: "blr-rural", stateCode: STATE_KA, stateName: "Karnataka", districtCode: 526, districtName: "Bengaluru Rural", short: "Bengaluru Rural, KA" },
] as const;

/** States whose record portals ZameenCheck checks today (Mahabhulekh / Bhoomi). */
export const LIVE_STATES = new Set([STATE_MH, STATE_KA]);
/** Rule-pack state code used elsewhere in the app ("MH" / "KA"). */
export const RULE_PACK_STATE: Record<number, string> = { [STATE_MH]: "MH", [STATE_KA]: "KA" };
export const HUB_DISTRICTS = new Set<number>(QUICK_HUBS.map((h) => h.districtCode));

/* ───────────── state-specific vocabulary ───────────── */

const TIER: Record<number, string> = {
  27: "Taluka", 30: "Taluka", 24: "Taluka", 38: "Taluka",
  29: "Taluk", 33: "Taluk", 32: "Taluk", 34: "Taluk",
  28: "Mandal", 36: "Mandal",
  9: "Tehsil", 5: "Tehsil", 8: "Tehsil", 23: "Tehsil", 3: "Tehsil", 6: "Tehsil", 2: "Tehsil", 22: "Tehsil", 1: "Tehsil", 37: "Tehsil", 21: "Tehsil", 7: "Tehsil", 4: "Tehsil",
  19: "Block", 20: "Block / Circle", 10: "Block / Anchal",
  18: "Circle",
};
/** Local name of the sub-district tier, e.g. "Taluka" (MH), "Taluk" (KA), "Tehsil" (UP), "Mandal" (AP). */
export const subDistrictTerm = (stateCode: number | null | undefined) => (stateCode && TIER[stateCode]) || "Sub-District";

const SURVEY: Record<number, string> = {
  27: "Survey / Gat No.", 29: "Survey No. (Sy. No.)", 30: "Survey No.", 24: "Survey / Block No.", 28: "Survey No.", 36: "Survey No.", 33: "Survey No.", 32: "Survey / Re-survey No.",
  9: "Khasra No.", 5: "Khasra No.", 8: "Khasra No.", 23: "Khasra No.", 3: "Khasra No.", 6: "Khasra / Killa No.", 2: "Khasra No.", 22: "Khasra No.", 10: "Khesra No.", 20: "Plot No.", 1: "Khasra No.", 7: "Khasra No.",
  19: "Dag / Plot No.", 18: "Dag No.", 21: "Plot No.",
};
/** What the land record calls a parcel number in this state. */
export const surveyTerm = (stateCode: number | null | undefined) => (stateCode && SURVEY[stateCode]) || "Survey / Khasra No.";

/** Record-of-Rights name, for helper text. */
export const recordOfRights = (stateCode: number | null | undefined) =>
  stateCode === STATE_MH ? "7/12 (Satbara)" : stateCode === STATE_KA ? "RTC (Pahani)" : stateCode === 9 || stateCode === 5 ? "Khatauni" : stateCode === 8 ? "Jamabandi" : "Record of Rights";

/* ───────────── search ───────────── */

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ऀ-෿]+/g, " ")
    .trim();

/** Rank names for a query: exact → prefix → word-prefix → substring. Stable for equal scores. */
export function rankByQuery<T>(items: readonly T[], q: string, name: (t: T) => string, limit = Infinity): T[] {
  const f = fold(q);
  if (!f) return items.slice(0, limit);
  const out: { t: T; s: number; i: number }[] = [];
  items.forEach((t, i) => {
    const n = fold(name(t));
    let s = -1;
    if (n === f) s = 0;
    else if (n.startsWith(f)) s = 1;
    else if (n.split(" ").some((w) => w.startsWith(f))) s = 2;
    else if (n.includes(f)) s = 3;
    else if (n.replace(/ /g, "").includes(f.replace(/ /g, ""))) s = 4;
    if (s >= 0) out.push({ t, s, i });
  });
  out.sort((a, b) => a.s - b.s || a.i - b.i);
  return out.slice(0, limit).map((x) => x.t);
}
