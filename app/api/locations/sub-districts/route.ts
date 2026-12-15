import { respond } from "@/lib/locations/route-helpers";
import { DistrictQuery, listSubDistricts } from "@/lib/locations/server";

/** GET /api/locations/sub-districts?district_code=490&q=&limit=&offset= — Talukas / Tehsils / Mandals. */
export async function GET(req: Request) {
  return respond(async () => {
    const q = DistrictQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    return listSubDistricts(q.district_code, q.q, q.limit, q.offset);
  }, "Unknown district_code, or LGD lists no sub-districts for it");
}
