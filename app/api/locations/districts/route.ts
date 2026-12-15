import { respond } from "@/lib/locations/route-helpers";
import { listDistricts, StateQuery } from "@/lib/locations/server";

/** GET /api/locations/districts?state_code=27&q=&limit=&offset= */
export async function GET(req: Request) {
  return respond(async () => {
    const q = StateQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    return listDistricts(q.state_code, q.q, q.limit, q.offset);
  }, "Unknown state_code");
}
