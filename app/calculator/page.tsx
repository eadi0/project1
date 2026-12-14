import type { Metadata } from "next";
import { CostCalculator, type CalculatorPrefill } from "@/components/calculator/cost-calculator";
import { getRecordById } from "@/lib/data/land-records";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";

export const metadata: Metadata = { title: "Total Landed Cost & Stamp Duty Calculator" };

export default async function CalculatorPage({ searchParams }: { searchParams: Promise<{ record?: string }> }) {
  const { record: recordId } = await searchParams;
  const r = recordId ? getRecordById(recordId) : undefined;
  const circle = r ? Math.round(r.circleRatePerSqm * r.areaSqm) : 7_200_000;
  const prefill: CalculatorPrefill = r
    ? {
        recordId: r.id,
        plotLabel: `${r.village} ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}`,
        stateCode: r.stateCode,
        zoneId: r.zoneId,
        dealPrice: Math.round((circle * 1.15) / 10000) * 10000,
        circleValue: circle,
        landType: r.landClass === "AGRICULTURAL" ? "AGRICULTURAL" : "NON_AGRICULTURAL",
      }
    : { stateCode: "MH", zoneId: "MH-PUNE-PMC", dealPrice: 8_500_000, circleValue: circle, landType: "NON_AGRICULTURAL" };
  return <CostCalculator packs={rulePackSummaries()} upcoming={UPCOMING_STATES} prefill={prefill} />;
}
