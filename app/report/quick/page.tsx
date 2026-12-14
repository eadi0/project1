import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch } from "lucide-react";
import { QuickReport } from "@/components/report/quick-report";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { getRecordById, LAND_RECORDS } from "@/lib/data/land-records";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Free Quick Check" };

export default async function QuickCheckPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const record = id ? getRecordById(id) : undefined;
  if (record) return <QuickReport data={buildLookupResponse(record, "id")} />;

  return (
    <div className="container max-w-3xl py-16 text-center">
      <FileSearch className="mx-auto size-12 text-brand-300" />
      <h1 className="mt-4 font-serif text-3xl font-semibold text-brand-700">{id ? "We couldn't find that plot" : "Pick a plot to check"}</h1>
      <p className="mt-2 text-muted-foreground">Search by Survey / Gat number, ULPIN or map pin — or open one of the sample plots below.</p>
      <Button className="mt-6" asChild>
        <Link href="/">Go to Plot Lookup</Link>
      </Button>
      <ul className="mt-10 grid gap-2 text-left sm:grid-cols-2">
        {LAND_RECORDS.map((r) => (
          <li key={r.id}>
            <Link href={`/report/quick?id=${r.id}`} className="block rounded-lg border bg-card p-3 text-sm hover:border-brand-300">
              <span className="font-semibold text-brand-700">{r.village}</span> — {r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}
              <span className="block text-xs text-muted-foreground">{r.taluka}, {r.district}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
