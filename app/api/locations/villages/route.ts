import { respond } from "@/lib/locations/route-helpers";
import { listVillages, SubDistrictQuery } from "@/lib/locations/server";

/** GET /api/locations/villages?sub_district_code=4193&q=wag&limit=50&offset=0 — paginated, searchable. */
export async function GET(req: Request) {
  return respond(async () => {
    const q = SubDistrictQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    return listVillages(q.sub_district_code, q.q, q.limit, q.offset);
  }, "Unknown sub_district_code, or LGD lists no villages under it");
}
