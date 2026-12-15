import { respond } from "@/lib/locations/route-helpers";
import { listStates, PageQuery } from "@/lib/locations/server";

/** GET /api/locations/states?q=&limit=&offset= — all 36 States / UTs with LGD codes. */
export async function GET(req: Request) {
  return respond(async () => {
    const q = PageQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
    return listStates(q.q, q.limit, q.offset);
  }, "No states");
}
