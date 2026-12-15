/**
 * Bundled State / District boundaries for the single-file static build
 * (≈75 KB of States + ≈330 KB of Districts across 36 files).
 */
import type { BoundaryFeature, BoundarySource } from "@/lib/geo/boundaries";
import states from "../public/data/boundaries/states.json";

type File = { v: number; f: BoundaryFeature[] };
const mods = import.meta.glob("../public/data/boundaries/districts/*.json", { eager: true }) as Record<string, { default: File }>;
const byState = new Map<number, BoundaryFeature[]>();
for (const [path, mod] of Object.entries(mods)) byState.set(Number(path.match(/(\d+)\.json$/)![1]), mod.default.f);

export const bundledBoundarySource: BoundarySource = {
  states: async () => (states as unknown as File).f,
  districts: async (s) => byState.get(s) ?? [],
};
