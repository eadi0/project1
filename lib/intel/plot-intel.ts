import type { BoundaryIntel, HazardOverlay, HazardStatus, LandRecord, Localized, PlotIntel, Verdict } from "@/lib/types/domain";
import { PLOT_INTEL } from "@/lib/data/plot-intel";
import { area, ccw, insetEdge, intersectConvex, M_TO_FT, scaleAbout, toLocalMetres, type Pt } from "./geometry";

/** Distance band (beyond the statutory buffer) inside which a hazard is flagged for watching. */
export const WATCH_BAND_M = 500;

export function hazardStatus(distanceM: number, bufferM: number): HazardStatus {
  if (distanceM <= bufferM) return "AFFECTED";
  if (distanceM <= bufferM + WATCH_BAND_M) return "WATCH";
  return "CLEAR";
}

export const HAZARD_VERDICT: Record<HazardStatus, Verdict> = { CLEAR: "CLEAR", WATCH: "NEEDS_ACTION", AFFECTED: "RED_FLAG" };

const GROUND_SOURCE: Record<string, Localized> = {
  MH: {
    en: "Bhu-Naksha geo-referenced boundary (indicative) — replaced by the surveyor's DGPS reading once a ground survey is ordered.",
    mr: "भू-नकाशा भू-संदर्भित हद्द (सूचक) — मोजणी मागवल्यावर सर्वेक्षकाच्या DGPS नोंदीने बदलली जाते.",
    hi: "भू-नक्शा भू-संदर्भित सीमा (सांकेतिक) — ज़मीनी सर्वेक्षण मँगाने पर सर्वेक्षक के DGPS से बदली जाती है।",
  },
  KA: {
    en: "Bhoomi survey sketch, geo-referenced (indicative) — replaced by the surveyor's DGPS reading once a ground survey is ordered.",
    mr: "भूमी सर्वेक्षण रेखाचित्र, भू-संदर्भित (सूचक) — मोजणी मागवल्यावर सर्वेक्षकाच्या DGPS नोंदीने बदलले जाते.",
    hi: "भूमि सर्वे स्केच, भू-संदर्भित (सांकेतिक) — ज़मीनी सर्वेक्षण मँगाने पर सर्वेक्षक के DGPS से बदला जाता है।",
  },
};

export function getPlotIntel(record: LandRecord): PlotIntel {
  const raw = PLOT_INTEL[record.id];
  const boundary: BoundaryIntel = {
    groundSource: GROUND_SOURCE[record.stateCode] ?? GROUND_SOURCE.MH,
    encroachments: raw?.encroachments ?? [],
    reliefM: raw?.reliefM ?? 1,
  };
  const hazards: HazardOverlay[] = (raw?.hazards ?? []).map((h) => ({ ...h, status: hazardStatus(h.distanceM, h.bufferM) }));
  return {
    recordId: record.id,
    familyTree:
      raw?.familyTree ??
      record.owners.map((o, i) => ({
        id: `o${i}`,
        name: o.name,
        relation: { en: "Owner on record" },
        status: "ON_RECORD" as const,
        share: o.share,
        evidence: o.viaMutation,
      })),
    boundary,
    hazards,
    appreciation: raw?.appreciation ?? { score: 50, drivers: [], drags: [] },
  };
}

export interface BoundaryTwin {
  paper: Pt[];
  ground: Pt[];
  overlap: Pt[];
  paperAreaSqm: number;
  groundAreaSqm: number;
  /** Intersection-over-union of paper and ground boundaries, 0–100. */
  matchPct: number;
  /** Largest encroachment depth, feet (0 when none). */
  maxEncroachmentFt: number;
}

/**
 * Paper boundary = Record-of-Rights polygon. Ground boundary = the map/survey
 * outline: scaled to the map area when the variance is unexplained, or inset
 * along the encroached edges when the cause is known.
 */
export function boundaryTwin(record: LandRecord, intel: PlotIntel): BoundaryTwin {
  // The stored polygon is a simplified outline; normalise it to the Record-of-Rights area.
  const raw = ccw(toLocalMetres(record.polygon));
  const paper = scaleAbout(raw, Math.sqrt(record.mapMatch.recordAreaSqm / area(raw)));
  let ground: Pt[];
  if (intel.boundary.encroachments.length) {
    ground = intel.boundary.encroachments.reduce((poly, e) => insetEdge(poly, e.edge, e.depthM), paper);
  } else {
    const ratio = record.mapMatch.mapAreaSqm / record.mapMatch.recordAreaSqm;
    ground = scaleAbout(paper, Math.sqrt(Math.min(1.25, Math.max(0.75, ratio))));
  }
  const overlap = intersectConvex(ground, paper);
  const a = area(paper), b = area(ground), i = area(overlap);
  const union = a + b - i;
  return {
    paper,
    ground,
    overlap,
    paperAreaSqm: a,
    groundAreaSqm: b,
    matchPct: union > 0 ? (i / union) * 100 : 0,
    maxEncroachmentFt: Math.max(0, ...intel.boundary.encroachments.map((e) => e.depthM * M_TO_FT)),
  };
}
