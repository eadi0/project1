/**
 * Browser-side access to the LGD shards. Each level is one small static file,
 * fetched only when the user drills down, and cached for the session.
 *
 * The source is swappable: the hosted app reads /data/locations/*; the
 * single-file static build installs a bundled source for the launch hubs.
 */
import type { AreaEntry, LocationMeta, StateEntry, VillageEntry } from "./index";

export interface LocationSource {
  meta(): Promise<LocationMeta | null>;
  states(): Promise<StateEntry[]>;
  districts(stateCode: number): Promise<AreaEntry[]>;
  subDistricts(districtCode: number): Promise<AreaEntry[]>;
  /** null = this build does not carry that village list (static demo outside the hubs). */
  villages(subDistrictCode: number): Promise<VillageEntry[] | null>;
}

export class LocationLoadError extends Error {}

export function httpLocationSource(base = "/data/locations"): LocationSource {
  const cache = new Map<string, Promise<unknown>>();
  const get = <T,>(path: string, emptyOn404 = false): Promise<T> => {
    let p = cache.get(path) as Promise<T> | undefined;
    if (!p) {
      p = fetch(`${base}/${path}`).then(async (r) => {
        if (r.status === 404 && emptyOn404) return [] as unknown as T;
        if (!r.ok) throw new LocationLoadError(`Could not load ${path} (HTTP ${r.status})`);
        return (await r.json()) as T;
      });
      // Do not cache failures — let the user retry.
      p.catch(() => cache.delete(path));
      cache.set(path, p);
    }
    return p;
  };
  return {
    meta: () => get<LocationMeta>("meta.json").catch(() => null),
    states: () => get<StateEntry[]>("states.json"),
    districts: (s) => get<AreaEntry[]>(`districts/${s}.json`, true),
    subDistricts: (d) => get<AreaEntry[]>(`subdistricts/${d}.json`, true),
    villages: (sd) => get<VillageEntry[]>(`villages/${sd}.json`, true),
  };
}

let current: LocationSource = httpLocationSource();
export const locationSource = () => current;
/** Replace the data source (used by the single-file static build). */
export function setLocationSource(s: LocationSource) {
  current = s;
}
