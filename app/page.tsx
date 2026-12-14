import { HomeView } from "@/components/home/home-view";
import { LAND_RECORDS } from "@/lib/data/land-records";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";
import { buildPlotCard } from "@/lib/intel/plot-card";
import { buildHeroPreview } from "@/lib/intel/hero-preview";

export default function HomePage() {
  return <HomeView packs={rulePackSummaries()} upcoming={UPCOMING_STATES} cards={LAND_RECORDS.map(buildPlotCard)} preview={buildHeroPreview()} />;
}
