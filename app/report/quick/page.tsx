import type { Metadata } from "next";
import { QuickReport, type WorkspaceTab } from "@/components/report/quick-report";
import { QuickCheckIndex } from "@/components/quick-check/quick-check-index";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { getRecordById, LAND_RECORDS } from "@/lib/data/land-records";
import { buildPlotCard } from "@/lib/intel/plot-card";

export const metadata: Metadata = {
  title: "Free Quick Check & 60-second Risk Pre-Screener",
  description: "Answer six questions to get a 0–100 buyer risk score and the documents to demand before paying a token, or open a plot's free Quick Check report.",
};

const TABS: WorkspaceTab[] = ["overview", "twin", "family", "hazard", "rules"];

export default async function QuickCheckPage({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string }> }) {
  const { id, tab } = await searchParams;
  const record = id ? getRecordById(id) : undefined;
  if (record) {
    const initialTab = TABS.includes(tab as WorkspaceTab) ? (tab as WorkspaceTab) : "overview";
    return <QuickReport data={buildLookupResponse(record, "id")} initialTab={initialTab} />;
  }
  return <QuickCheckIndex missing={Boolean(id)} cards={LAND_RECORDS.map(buildPlotCard)} />;
}
