import type { Metadata } from "next";
import { StateRulesGuide } from "@/components/state-rules/state-rules-guide";

export const metadata: Metadata = {
  title: "State Land Rules & Eligibility Guide",
  description: "Who may buy agricultural land in each Indian State and UT, local land-record names, conversion rules, stamp duty and an instant buyer-eligibility check.",
};

export default async function StateRulesPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state } = await searchParams;
  const code = Number(state);
  return <StateRulesGuide initialState={Number.isInteger(code) && code > 0 ? code : undefined} />;
}
