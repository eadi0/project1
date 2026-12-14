import { getRecordById } from "@/lib/data/land-records";
import type { Localized, Verdict } from "@/lib/types/domain";
import { DICTIONARIES, type DictKey } from "@/lib/i18n/dictionaries";
import { buildPlotCard, type PlotCardData } from "./plot-card";
import { boundaryTwin, getPlotIntel } from "./plot-intel";

export interface HeroPreview {
  card: PlotCardData;
  paper: Array<[number, number]>;
  ground: Array<[number, number]>;
  overlap: Array<[number, number]>;
  reliefM: number;
  chips: Array<{ key: DictKey; value: Localized; verdict: Verdict }>;
}

const dict = (k: DictKey): Localized => ({ en: DICTIONARIES.en[k], mr: DICTIONARIES.mr[k], hi: DICTIONARIES.hi[k] });

/** Data for the home page's "Live Sample Preview" — derived from the record, never hard-coded. */
export function buildHeroPreview(recordId = "MH-PUN-MUL-HINJEWADI-245"): HeroPreview | null {
  const record = getRecordById(recordId);
  if (!record) return null;
  const card = buildPlotCard(record);
  const intel = getPlotIntel(record);
  const twin = boundaryTwin(record, intel);
  const xy = (pts: { x: number; y: number }[]) => pts.map((p) => [p.x, p.y] as [number, number]);
  const v = card.verdict;
  return {
    card,
    paper: xy(twin.paper),
    ground: xy(twin.ground),
    overlap: xy(twin.overlap),
    reliefM: intel.boundary.reliefM,
    chips: [
      {
        key: "chip.title",
        value: v === "CLEAR" ? dict("chip.title.clear") : intel.familyTree.some((n) => n.status === "MISSING_RELEASE") ? dict("chip.title.pending") : card.risk.label,
        verdict: v,
      },
      { key: "chip.boundary", value: { en: `${twin.matchPct.toFixed(1)}%` }, verdict: twin.matchPct >= 97 ? "CLEAR" : twin.matchPct >= 90 ? "NEEDS_ACTION" : "RED_FLAG" },
      { key: "chip.escrow", value: dict(v === "CLEAR" ? "chip.escrow.ready" : v === "NEEDS_ACTION" ? "chip.escrow.gated" : "chip.escrow.blocked"), verdict: v },
    ],
  };
}
