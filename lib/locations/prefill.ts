/**
 * Hand-off from the Land Map's jurisdiction card to the plot lookup form:
 * the map stores the picked LGD codes, the lookup form consumes them once.
 * sessionStorage keeps it working in both the hosted app and the static build.
 */
export interface LookupPrefill {
  stateCode: number;
  districtCode: number | null;
  subDistrictCode: number | null;
  villageCode: number | null;
}

const KEY = "zc.lookupPrefill";

export function setLookupPrefill(p: LookupPrefill) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() }));
  } catch {
    /* storage blocked: the form simply starts empty */
  }
}

/** Returns and clears a prefill written in the last 10 minutes. */
export function consumeLookupPrefill(): LookupPrefill | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const p = JSON.parse(raw) as LookupPrefill & { at?: number };
    if (!p || typeof p.stateCode !== "number" || Date.now() - (p.at ?? 0) > 10 * 60_000) return null;
    return { stateCode: p.stateCode, districtCode: p.districtCode ?? null, subDistrictCode: p.subDistrictCode ?? null, villageCode: p.villageCode ?? null };
  } catch {
    return null;
  }
}
