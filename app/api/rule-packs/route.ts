import { json } from "@/lib/api/http";
import { rulePackSummaries, UPCOMING_STATES } from "@/lib/rule-packs/registry";

/** GET /api/rule-packs — live state packs + upcoming states. */
export async function GET() {
  return json({ packs: rulePackSummaries(), upcoming: UPCOMING_STATES });
}
