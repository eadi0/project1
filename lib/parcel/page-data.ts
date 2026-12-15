/**
 * Page-level data prep shared by the Next.js routes and the static build,
 * so the two never drift (e.g. plot labels, calculator defaults).
 */
import type { CalculatorPrefill } from "@/components/calculator/cost-calculator";
import { getRecordById, LAND_RECORDS } from "@/lib/data/land-records";

const surveyOf = (r: { surveyNo: string; hissa?: string }) => (r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo);

/** Plot options for the Deal Tracker's order form: "Village, Taluka — Survey (District)". */
export function dealPlots() {
  return LAND_RECORDS.map((r) => ({ id: r.id, stateCode: r.stateCode, label: `${r.village}, ${r.taluka} — ${surveyOf(r)} (${r.district})` }));
}

/** Landed-cost prefill for a sample record, or neutral defaults. */
export function calculatorPrefill(recordId?: string): CalculatorPrefill {
  const r = recordId ? getRecordById(recordId) : undefined;
  if (!r) return { stateCode: "MH", zoneId: "MH-PUNE-PMC", dealPrice: 8_500_000, circleValue: 7_200_000, landType: "NON_AGRICULTURAL" };
  const circle = Math.round(r.circleRatePerSqm * r.areaSqm);
  return {
    recordId: r.id,
    plotLabel: `${r.village} ${surveyOf(r)}`,
    stateCode: r.stateCode,
    zoneId: r.zoneId,
    dealPrice: Math.round((circle * 1.15) / 10000) * 10000,
    circleValue: circle,
    landType: r.landClass === "AGRICULTURAL" ? "AGRICULTURAL" : "NON_AGRICULTURAL",
  };
}
