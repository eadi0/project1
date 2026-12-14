import type { LandRecord } from "@/lib/types/domain";
import { getRulePack } from "@/lib/rule-packs/registry";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";
import { getPlotIntel } from "@/lib/intel/plot-intel";

/** Shape returned by /api/lookup for a single record. */
export function buildLookupResponse(record: LandRecord, matchedBy: string, extra?: Record<string, unknown>) {
  const pack = getRulePack(record.stateCode);
  if (!pack) throw new Error(`No rule pack for ${record.stateCode}`);
  const zone = pack.zones.find((z) => z.id === record.zoneId);
  return {
    matchedBy,
    ...extra,
    record,
    context: {
      stateName: pack.stateName,
      rulePackVersion: pack.version,
      terminology: pack.terminology,
      zone: zone ? { id: zone.id, name: zone.name, isRural: zone.isRural } : null,
      circleValue: Math.round(record.circleRatePerSqm * record.areaSqm),
      fragmentation: pack.fragmentation,
      localAreaUnits: pack.localAreaUnits,
    },
    /** Property-level checks (no buyer profile) — powers the traffic-light summary. */
    propertyCheck: evaluateEligibility(record, pack, null),
    /** Family tree, boundary deltas, planning hazards and appreciation inputs. */
    intel: getPlotIntel(record),
  };
}
export type LookupResponse = ReturnType<typeof buildLookupResponse>;
