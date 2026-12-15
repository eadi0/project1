/**
 * Static-build counterparts of the app/ server pages: same data prep, same components.
 */
import * as React from "react";
import { HomeView } from "@/components/home/home-view";
import { PlotIntelCard } from "@/components/intel/plot-intel-card";
import { buildPlotCard } from "@/lib/intel/plot-card";
import { buildHeroPreview } from "@/lib/intel/hero-preview";
import { QuickReport } from "@/components/report/quick-report";
import { CostCalculator, type CalculatorPrefill } from "@/components/calculator/cost-calculator";
import { DealTracker } from "@/components/deal/deal-tracker";
import { PartnerPortal } from "@/components/partner/partner-portal";
import { LandMapViewer } from "@/components/map/land-map-viewer";
import { StateRulesGuide } from "@/components/state-rules/state-rules-guide";
import { getLandMapData } from "@/lib/geo/datasets";
import { LAND_RECORDS, getRecordById } from "@/lib/data/land-records";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "./shims/next-link";
import type { Route } from "./router";

function Home() {
  const cards = React.useMemo(() => LAND_RECORDS.map(buildPlotCard), []);
  const preview = React.useMemo(() => buildHeroPreview(), []);
  return <HomeView packs={rulePackSummaries()} upcoming={UPCOMING_STATES} cards={cards} preview={preview} />;
}

function Quick({ id }: { id?: string }) {
  const record = id ? getRecordById(id) : undefined;
  if (record) return <QuickReport data={buildLookupResponse(record, "id")} />;
  return (
    <div className="container py-12">
      <div className="mx-auto max-w-2xl text-center">
        <FileSearch className="mx-auto size-10 text-brand-300" />
        <h1 className="mt-4 text-3xl font-extrabold text-brand-900">{id ? "We couldn't find that plot" : "Pick a plot to check"}</h1>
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
  "/map": "Land Map Explorer · ZameenCheck",
  "/state-rules": "State Land Rules & Eligibility Guide · ZameenCheck",
};

function LandMap({ focus }: { focus?: string }) {
  const data = React.useMemo(() => getLandMapData(), []);
  return (
    <div className="h-[calc(100dvh-4rem)] w-full">
      <h1 className="sr-only">Land Map Explorer</h1>
      <LandMapViewer data={data} focus={focus} />
    </div>
  );
}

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
    case "/map":
      return <LandMap focus={route.param} />;
    case "/state-rules":
      return <StateRulesGuide initialState={route.param ? Number(route.param) : undefined} />;
    default:
      return <Home />;
  }
}
