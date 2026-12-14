import { z } from "zod";
import { errorResponse, json, readJson } from "@/lib/api/http";
import { getRecordById } from "@/lib/data/land-records";
import { getRulePack } from "@/lib/rule-packs/registry";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";
import { BUYER_PROFILES } from "@/lib/types/domain";

const Body = z.object({
  recordId: z.string().min(1).max(80),
  buyerProfile: z.enum(BUYER_PROFILES),
});

/** POST /api/eligibility — "Can I buy this?" against the State Rule Pack. */
export async function POST(req: Request) {
  try {
    const body = Body.parse(await readJson(req));
    const record = getRecordById(body.recordId);
    if (!record) return json({ error: "Record not found" }, 404);
    const pack = getRulePack(record.stateCode);
    if (!pack) return json({ error: `No rule pack for ${record.stateCode}` }, 404);
    return json(evaluateEligibility(record, pack, body.buyerProfile));
  } catch (err) {
    return errorResponse(err);
  }
}
