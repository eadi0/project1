import type { BuyerProfile, LandRecord } from "@/lib/types/domain";
import type { FactName, Primitive, RulePack } from "./schema";

export type FactContext = Record<FactName, Primitive>;

/** Pure function: derive every fact the rule DSL can reference. */
export function resolveFacts(record: LandRecord, pack: RulePack, buyerProfile: BuyerProfile | null): FactContext {
  const zone = pack.zones.find((z) => z.id === record.zoneId);
  const standard =
    record.cultivation === "IRRIGATED" ? pack.fragmentation.standardAreaSqm.IRRIGATED : pack.fragmentation.standardAreaSqm.DRY;
  const belowStandard =
    pack.fragmentation.enabled && record.landClass === "AGRICULTURAL" && record.cultivation !== "NOT_APPLICABLE" && record.areaSqm < standard;

  return {
    "buyer.profile": buyerProfile,
    "land.class": record.landClass,
    "land.planningZone": record.planningZone,
    "land.tenure": record.tenure,
    "land.cultivation": record.cultivation,
    "land.areaSqm": record.areaSqm,
    "land.khataType": record.khataType,
    "land.isGrantedSCSTLand": record.isGrantedSCSTLand,
    "land.acquisitionNotified": record.acquisitionNotified,
    "land.layoutApproved": record.layoutApproved,
    "land.reraRegistered": record.reraRegistered,
    "land.mapMatch": record.mapMatch.status,
    "land.encumbranceCount": record.encumbrances.length,
    "land.bankChargeCount": record.encumbrances.filter((e) => e.kind === "BANK_CHARGE").length,
    "land.courtAttachmentCount": record.encumbrances.filter((e) => e.kind === "COURT_ATTACHMENT" || e.kind === "GOVT_DUES").length,
    "land.pendingMutationCount": record.mutations.filter((m) => m.status === "PENDING").length,
    "land.pendingLitigationCount": record.litigation.filter((l) => l.status === "PENDING").length,
    "land.ownerCount": record.owners.length,
    "land.belowStandardArea": belowStandard,
    "land.zoneIsRural": zone?.isRural ?? false,
    "land.titleChainGaps": record.titleChain.filter((t) => !t.verified).length,
  };
}
