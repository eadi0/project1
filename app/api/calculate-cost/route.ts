import { errorResponse, json, readJson } from "@/lib/api/http";
import { calculateLandedCost, CostInputSchema } from "@/lib/rule-engine/cost";
import { getRulePack } from "@/lib/rule-packs/registry";

/** POST /api/calculate-cost — itemised total landed cost from the State Rule Pack. */
export async function POST(req: Request) {
  try {
    const input = CostInputSchema.parse(await readJson(req));
    const pack = getRulePack(input.stateCode);
    if (!pack) return json({ error: `State ${input.stateCode} is not supported yet` }, 404);
    return json(calculateLandedCost(pack, input));
  } catch (err) {
    return errorResponse(err);
  }
}
