import type { Metadata } from "next";
import { CostCalculator } from "@/components/calculator/cost-calculator";
import { calculatorPrefill } from "@/lib/parcel/page-data";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";

export const metadata: Metadata = {
  title: "Total Landed Cost & Stamp Duty Calculator",
  description: "Stamp duty, registration, local cess, NA conversion, advocate and surveyor fees for any Indian state, with women and joint-buyer concessions.",
};

export default async function CalculatorPage({ searchParams }: { searchParams: Promise<{ record?: string }> }) {
  const { record } = await searchParams;
  return <CostCalculator packs={rulePackSummaries()} upcoming={UPCOMING_STATES} prefill={calculatorPrefill(record)} />;
}
