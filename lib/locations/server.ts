/**
 * Server-side reader for the LGD shards (public/data/locations). Backs the
 * /api/locations/* endpoints with the same files the browser fetches, so a
 * later Postgres-backed implementation can replace this module without
 * changing the API contract.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { rankByQuery, type AreaEntry, type LocationMeta, type StateEntry, type VillageEntry } from "./index";

const DIR = path.join(process.cwd(), "public/data/locations");
const cache = new Map<string, Promise<unknown | null>>();
const MAX_CACHE = 400;

async function load<T>(rel: string): Promise<T | null> {
  let p = cache.get(rel) as Promise<T | null> | undefined;
  if (!p) {
    p = readFile(path.join(DIR, rel), "utf8").then(
      (t) => JSON.parse(t) as T,
      (e: NodeJS.ErrnoException) => {
        if (e.code === "ENOENT") return null;
        throw e;
      },
    );
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
    cache.set(rel, p);
  }
  return p;
}

export class LocationsUnavailable extends Error {}

export async function meta(): Promise<LocationMeta> {
  const m = await load<LocationMeta>("meta.json");
  if (!m) throw new LocationsUnavailable("Location data has not been seeded. Run: npm run seed:lgd");
  return m;
}

const code = z.coerce.number().int().positive().max(9_999_999);
export const PageQuery = z.object({
  q: z.string().trim().max(80).optional().default(""),
  limit: z.coerce.number().int().min(1).max(1000).optional().default(100),
  offset: z.coerce.number().int().min(0).optional().default(0),
});
export const StateQuery = PageQuery.extend({ state_code: code });
export const DistrictQuery = PageQuery.extend({ district_code: code });
export const SubDistrictQuery = PageQuery.extend({ sub_district_code: code });

function page<T>(rows: T[], q: string, name: (t: T) => string, limit: number, offset: number) {
  const matched = q ? rankByQuery(rows, q, name) : rows;
  const data = matched.slice(offset, offset + limit);
  return { data, total: matched.length, limit, offset, next_offset: offset + data.length < matched.length ? offset + data.length : null };
}

export async function listStates(q: string, limit: number, offset: number) {
  const rows = (await load<StateEntry[]>("states.json")) ?? [];
  const p = page(rows, q, (s) => s.n, limit, offset);
  return { ...p, data: p.data.map((s) => ({ code: s.c, name: s.n, local_name: s.l ?? null, is_union_territory: s.ut, district_count: s.d })) };
}

export async function listDistricts(stateCode: number, q: string, limit: number, offset: number) {
  const rows = await load<AreaEntry[]>(`districts/${stateCode}.json`);
  if (!rows) return null;
  const p = page(rows, q, (r) => r[1], limit, offset);
  return { ...p, data: p.data.map(([c, n, k]) => ({ code: c, name: n, state_code: stateCode, sub_district_count: k })) };
}

export async function listSubDistricts(districtCode: number, q: string, limit: number, offset: number) {
  const rows = await load<AreaEntry[]>(`subdistricts/${districtCode}.json`);
  if (!rows) return null;
  const p = page(rows, q, (r) => r[1], limit, offset);
  return { ...p, data: p.data.map(([c, n, k]) => ({ code: c, name: n, district_code: districtCode, village_count: k })) };
}

export async function listVillages(subDistrictCode: number, q: string, limit: number, offset: number) {
  const rows = await load<VillageEntry[]>(`villages/${subDistrictCode}.json`);
  if (!rows) return null;
  const p = page(rows, q, (r) => r[1], limit, offset);
  return { ...p, data: p.data.map(([c, n]) => ({ code: c, name: n, sub_district_code: subDistrictCode })) };
}
