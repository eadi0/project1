import type { LandClass, LandRecord, Localized, Verdict } from "@/lib/types/domain";
import { getRulePack } from "@/lib/rule-packs/registry";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";
import { AREA_UNITS } from "@/lib/units";
import { boundaryTwin, getPlotIntel } from "./plot-intel";

export interface RiskChip {
  label: Localized;
  verdict: Verdict;
}

/** Everything a Property Intelligence Card needs — serialisable, computed server-side. */
export interface PlotCardData {
  id: string;
  stateCode: string;
  city: string;
  village: string;
  taluka: string;
  survey: string;
  ulpin: string;
  landClass: LandClass;
  areaSqft: number;
  areaGuntha: number;
  /** Paper boundary in local metres, for the mini outline. */
  outline: Array<[number, number]>;
  verdict: Verdict;
  /** Headline risk preview (traffic-light). */
  risk: RiskChip;
  /** Secondary alerts (co-heirs, encroachment, NRI). */
  alerts: RiskChip[];
  matchPct: number;
}

const L = (en: string, mr: string, hi: string): Localized => ({ en, mr, hi });

export function buildPlotCard(record: LandRecord): PlotCardData {
  const pack = getRulePack(record.stateCode);
  if (!pack) throw new Error(`No rule pack for ${record.stateCode}`);
  const property = evaluateEligibility(record, pack, null);
  const nri = evaluateEligibility(record, pack, "NRI_OCI");
  const intel = getPlotIntel(record);
  const twin = boundaryTwin(record, intel);

  const alerts: RiskChip[] = [];
  const missingHeirs = intel.familyTree.filter((n) => n.status === "MISSING_RELEASE").length;
  if (missingHeirs > 0)
    alerts.push({
      label: L(
        missingHeirs > 1 ? `Missing Co-Heir Alert (${missingHeirs})` : "Missing Co-Heir Alert",
        `सहवारस सोडपत्र नाही (${missingHeirs})`,
        `सह-वारिस त्याग पत्र नहीं (${missingHeirs})`,
      ),
      verdict: "NEEDS_ACTION",
    });
  if (twin.maxEncroachmentFt > 0) {
    const ft = twin.maxEncroachmentFt.toFixed(1);
    alerts.push({ label: L(`${ft}ft Boundary Encroachment`, `${ft} फूट हद्द अतिक्रमण`, `${ft} फ़ुट सीमा अतिक्रमण`), verdict: "RED_FLAG" });
  }
  if (nri.canBuy === false) alerts.push({ label: L("NRI Restricted", "NRI साठी प्रतिबंधित", "NRI के लिए प्रतिबंधित"), verdict: "RED_FLAG" });

  // Headline: a hard block first, then the most specific intelligence alert, then the top rule finding.
  const top = property.findings[0];
  let risk: RiskChip;
  if (top && top.severity === "BLOCK") risk = { label: top.badge, verdict: "RED_FLAG" };
  else if (alerts.length && alerts[0].label.en !== "NRI Restricted") risk = alerts[0];
  else if (top && top.severity === "ACTION") risk = { label: top.badge, verdict: "NEEDS_ACTION" };
  else risk = { label: L("Clear to Buy", "खरेदीस स्पष्ट", "खरीदने हेतु स्पष्ट"), verdict: "CLEAR" };

  return {
    id: record.id,
    stateCode: record.stateCode,
    city: record.stateCode === "MH" ? "Pune" : "Bengaluru",
    village: record.village,
    taluka: record.taluka,
    survey: record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo,
    ulpin: record.ulpin,
    landClass: record.landClass,
    areaSqft: record.areaSqm / AREA_UNITS.sqft.sqm,
    areaGuntha: record.areaSqm / AREA_UNITS.guntha.sqm,
    outline: twin.paper.map((p) => [p.x, p.y]),
    verdict: property.verdict,
    risk,
    alerts: alerts.filter((a) => a !== risk),
    matchPct: twin.matchPct,
  };
}
