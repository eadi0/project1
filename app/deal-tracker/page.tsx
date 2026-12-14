import type { Metadata } from "next";
import { DealTracker } from "@/components/deal/deal-tracker";
import { getRecordById, LAND_RECORDS } from "@/lib/data/land-records";

export const metadata: Metadata = { title: "Due Diligence Order & Deal Tracker" };

export default async function DealTrackerPage({ searchParams }: { searchParams: Promise<{ record?: string }> }) {
  const { record } = await searchParams;
  const plots = LAND_RECORDS.map((r) => ({
    id: r.id,
    stateCode: r.stateCode,
    label: `${r.village}, ${r.taluka} — ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo} (${r.stateCode === "MH" ? "Pune" : "Bengaluru"})`,
  }));
  const initialRecordId = record && getRecordById(record) ? record : undefined;
  return <DealTracker plots={plots} initialRecordId={initialRecordId} />;
}
