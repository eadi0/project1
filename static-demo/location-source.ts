/**
 * Bundled LGD source for the single-file static build. Carries every state,
 * district and sub-district (≈170 KB), plus the village lists of the launch-hub
 * districts only — the full 6.8 lakh villages stay with the hosted app.
 */
import type { LocationSource } from "@/lib/locations/client";
import type { AreaEntry, LocationMeta, StateEntry, VillageEntry } from "@/lib/locations";
import meta from "../public/data/locations/meta.json";
import states from "../public/data/locations/states.json";

type Mod<T> = Record<string, { default: T }>;
const districts = import.meta.glob("../public/data/locations/districts/*.json", { eager: true }) as Mod<AreaEntry[]>;
const subs = import.meta.glob("../public/data/locations/subdistricts/*.json", { eager: true }) as Mod<AreaEntry[]>;
const hubVillages = import.meta.glob(
  [
    // Pune (490)
    "../public/data/locations/villages/{4187,4188,4189,4190,4191,4192,4193,4194,4195,4196,4197,4198,4199,4200}.json",
    // Bengaluru Urban (525) and Bengaluru Rural (526)
    "../public/data/locations/villages/{5542,5543,5544,5545,7103,5601,5602,5603,5604}.json",
  ],
  { eager: true },
) as Mod<VillageEntry[]>;

const byCode = <T,>(mods: Mod<T>) => {
  const m = new Map<number, T>();
  for (const [path, mod] of Object.entries(mods)) m.set(Number(path.match(/(\d+)\.json$/)![1]), mod.default);
  return m;
};
const D = byCode(districts);
const S = byCode(subs);
const V = byCode(hubVillages);

export const bundledLocationSource: LocationSource = {
  meta: async () => meta as unknown as LocationMeta,
  states: async () => states as StateEntry[],
  districts: async (c) => D.get(c) ?? [],
  subDistricts: async (c) => S.get(c) ?? [],
  villages: async (c) => V.get(c) ?? (S.size && [...S.values()].some((l) => l.some((x) => x[0] === c && x[2] === 0)) ? [] : null),
};
