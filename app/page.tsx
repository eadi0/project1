import { HomeView, type SamplePlot } from "@/components/home/home-view";
import { LAND_RECORDS } from "@/lib/data/land-records";
import { getRulePack, rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";

export default function HomePage() {
  const samples: SamplePlot[] = LAND_RECORDS.map((r) => {
    const pack = getRulePack(r.stateCode)!;
    const res = evaluateEligibility(r, pack, null);
    const top = res.findings[0];
    return {
      id: r.id,
      label: `${r.village} — ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}`,
      sub: `${r.taluka}, ${r.district} · ${r.landClass === "AGRICULTURAL" ? "Agricultural" : "Non-agricultural"}`,
      stateCode: r.stateCode,
      verdict: res.verdict,
      headline: top ? top.title : { en: "No issues on public record" },
    };
  });
  return <HomeView packs={rulePackSummaries()} upcoming={UPCOMING_STATES} samples={samples} />;
}
