import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch } from "lucide-react";
import { QuickReport, type WorkspaceTab } from "@/components/report/quick-report";
import { PlotIntelCard } from "@/components/intel/plot-intel-card";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { getRecordById, LAND_RECORDS } from "@/lib/data/land-records";
import { buildPlotCard } from "@/lib/intel/plot-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Free Quick Check" };

const TABS: WorkspaceTab[] = ["overview", "twin", "family", "hazard", "rules"];

export default async function QuickCheckPage({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string }> }) {
  const { id, tab } = await searchParams;
  const record = id ? getRecordById(id) : undefined;
  if (record) {
    const initialTab = TABS.includes(tab as WorkspaceTab) ? (tab as WorkspaceTab) : "overview";
    return <QuickReport data={buildLookupResponse(record, "id")} initialTab={initialTab} />;
  }
  return <QuickCheckIndex missing={Boolean(id)} />;
}

function QuickCheckIndex({ missing }: { missing: boolean }) {
  return (
    <div className="container py-12">
      <div className="mx-auto max-w-2xl text-center">
        <FileSearch className="mx-auto size-10 text-brand-300" />
        <h1 className="mt-4 text-3xl font-extrabold text-brand-900">{missing ? "We couldn't find that plot" : "Pick a plot to check"}</h1>
        <p className="mt-2 text-muted-foreground">Search by Survey / Gat number, ULPIN or map pin — or open one of the sample plots below.</p>
        <Button className="mt-6" asChild>
          <Link href="/">Go to Plot Lookup</Link>
        </Button>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LAND_RECORDS.map((r, i) => (
          <PlotIntelCard key={r.id} card={buildPlotCard(r)} index={i} />
        ))}
      </div>
    </div>
  );
}
