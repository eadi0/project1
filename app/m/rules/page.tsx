import type { Metadata } from "next";
import { MobileRules } from "@/components/mobile/mobile-rules";

export const metadata: Metadata = { title: "Mobile — State Rules & Eligibility" };

export default async function MobileRulesPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state } = await searchParams;
  const code = Number(state);
  return <MobileRules initialState={Number.isInteger(code) && code > 0 ? code : undefined} />;
}
