import type { Metadata } from "next";
import { DealTracker } from "@/components/deal/deal-tracker";
import { getRecordById } from "@/lib/data/land-records";
import { dealPlots } from "@/lib/parcel/page-data";

export const metadata: Metadata = { title: "Due Diligence Order & Deal Tracker" };

export default async function DealTrackerPage({ searchParams }: { searchParams: Promise<{ record?: string }> }) {
  const { record } = await searchParams;
  const initialRecordId = record && getRecordById(record) ? record : undefined;
  return <DealTracker plots={dealPlots()} initialRecordId={initialRecordId} />;
}
