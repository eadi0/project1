/**
 * Static-build counterparts of the app/ server pages: same data prep, same components.
 */
import * as React from "react";
import { HomeView, type SamplePlot } from "@/components/home/home-view";
import { QuickReport } from "@/components/report/quick-report";
import { CostCalculator, type CalculatorPrefill } from "@/components/calculator/cost-calculator";
import { DealTracker } from "@/components/deal/deal-tracker";
import { PartnerPortal } from "@/components/partner/partner-portal";
import { LAND_RECORDS, getRecordById } from "@/lib/data/land-records";
import { getRulePack, rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "./shims/next-link";
import type { Route } from "./router";

function Home() {
  const samples: SamplePlot[] = React.useMemo(
    () =>
      LAND_RECORDS.map((r) => {
        const res = evaluateEligibility(r, getRulePack(r.stateCode)!, null);
        const top = res.findings[0];
        return {
          id: r.id,
          label: `${r.village} — ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}`,
          sub: `${r.taluka}, ${r.district} · ${r.landClass === "AGRICULTURAL" ? "Agricultural" : "Non-agricultural"}`,
          stateCode: r.stateCode,
          verdict: res.verdict,
          headline: top ? top.title : { en: "No issues on public record" },
        };
      }),
    [],
  );
  return <HomeView packs={rulePackSummaries()} upcoming={UPCOMING_STATES} samples={samples} />;
}

function Quick({ id }: { id?: string }) {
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

function Calculator({ recordId }: { recordId?: string }) {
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

function Deal({ record }: { record?: string }) {
  const plots = LAND_RECORDS.map((r) => ({
    id: r.id,
    stateCode: r.stateCode,
    label: `${r.village}, ${r.taluka} — ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo} (${r.stateCode === "MH" ? "Pune" : "Bengaluru"})`,
  }));
  const initialRecordId = record && getRecordById(record) ? record : undefined;
  return <DealTracker plots={plots} initialRecordId={initialRecordId} />;
}

const TITLES: Record<string, string> = {
  "/": "ZameenCheck — The Buyer's Shield for Indian land",
  "/report/quick": "Free Quick Check · ZameenCheck",
  "/calculator": "Total Landed Cost & Stamp Duty Calculator · ZameenCheck",
  "/deal-tracker": "Due Diligence Order & Deal Tracker · ZameenCheck",
  "/partner-portal": "Empanelled Lawyer & Surveyor Workbench · ZameenCheck",
};

export function RoutePage({ route }: { route: Route }) {
  React.useEffect(() => {
    document.title = TITLES[route.path] ?? TITLES["/"];
  }, [route.path]);
  switch (route.path) {
    case "/report/quick":
      return <Quick id={route.param} />;
    case "/calculator":
      return <Calculator recordId={route.param} />;
    case "/deal-tracker":
      return <Deal record={route.param} />;
    case "/partner-portal":
      return <PartnerPortal initialOrderId={route.param} />;
    default:
      return <Home />;
  }
}
