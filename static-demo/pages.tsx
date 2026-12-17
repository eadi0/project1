/**
 * Static-build counterparts of the app/ server pages: same data prep, same components.
 */
import * as React from "react";
import { HomeView } from "@/components/home/home-view";
import { QuickCheckIndex } from "@/components/quick-check/quick-check-index";
import { buildPlotCard } from "@/lib/intel/plot-card";
import { buildHeroPreview } from "@/lib/intel/hero-preview";
import { QuickReport } from "@/components/report/quick-report";
import { CostCalculator } from "@/components/calculator/cost-calculator";
import { calculatorPrefill, dealPlots } from "@/lib/parcel/page-data";
import { DealTracker } from "@/components/deal/deal-tracker";
import { PartnerPortal } from "@/components/partner/partner-portal";
import { LandMapViewer } from "@/components/map/land-map-viewer";
import { MobileHome } from "@/components/mobile/mobile-home";
import { MobileMap } from "@/components/mobile/mobile-map";
import { MobileRules } from "@/components/mobile/mobile-rules";
import { MobileTracker } from "@/components/mobile/mobile-tracker";
import { StateRulesGuide } from "@/components/state-rules/state-rules-guide";
import { getLandMapData } from "@/lib/geo/datasets";
import { LAND_RECORDS, getRecordById } from "@/lib/data/land-records";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import type { Route } from "./router";

function Home() {
  const cards = React.useMemo(() => LAND_RECORDS.map(buildPlotCard), []);
  const preview = React.useMemo(() => buildHeroPreview(), []);
  return <HomeView packs={rulePackSummaries()} upcoming={UPCOMING_STATES} cards={cards} preview={preview} />;
}

function Quick({ id }: { id?: string }) {
  const record = id ? getRecordById(id) : undefined;
  const cards = React.useMemo(() => LAND_RECORDS.map(buildPlotCard), []);
  if (record) return <QuickReport data={buildLookupResponse(record, "id")} />;
  return <QuickCheckIndex missing={Boolean(id)} cards={cards} />;
}

function Calculator({ recordId }: { recordId?: string }) {
  return <CostCalculator packs={rulePackSummaries()} upcoming={UPCOMING_STATES} prefill={calculatorPrefill(recordId)} />;
}

function Deal({ record }: { record?: string }) {
  const plots = React.useMemo(() => dealPlots(), []);
  const initialRecordId = record && getRecordById(record) ? record : undefined;
  return <DealTracker plots={plots} initialRecordId={initialRecordId} />;
}

const TITLES: Record<string, string> = {
  "/": "ZameenCheck — The Buyer's Shield for Indian land",
  "/report/quick": "Free Quick Check & Risk Pre-Screener · ZameenCheck",
  "/calculator": "Total Landed Cost & Stamp Duty Calculator · ZameenCheck",
  "/deal-tracker": "Due Diligence Order & Deal Tracker · ZameenCheck",
  "/partner-portal": "Empanelled Lawyer & Surveyor Workbench · ZameenCheck",
  "/map": "Land Map Explorer · ZameenCheck",
  "/state-rules": "State Land Rules & Eligibility Guide · ZameenCheck",
  "/m": "Mobile — Plot Lookup & Quick Shield · ZameenCheck",
  "/m/map": "Mobile — Land Map · ZameenCheck",
  "/m/rules": "Mobile — State Rules & Eligibility · ZameenCheck",
  "/m/tracker": "Mobile — Deal Tracker & Escrow · ZameenCheck",
};

function MobileLandMap({ layer }: { layer?: string }) {
  const data = React.useMemo(() => getLandMapData(), []);
  return <MobileMap data={data} initialLayer={layer === "flood" || layer === "rera" || layer === "grid" ? layer : undefined} />;
}

function LandMap({ focus }: { focus?: string }) {
  const data = React.useMemo(() => getLandMapData(), []);
  return (
    <div className="h-[calc(100dvh-4rem-1px-var(--plotbar,0px))] w-full">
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
    case "/m":
      return <MobileHome />;
    case "/m/map":
      return <MobileLandMap layer={route.param} />;
    case "/m/rules":
      return <MobileRules initialState={route.param ? Number(route.param) || undefined : undefined} />;
    case "/m/tracker":
      return <MobileTracker />;
    default:
      return <Home />;
  }
}
