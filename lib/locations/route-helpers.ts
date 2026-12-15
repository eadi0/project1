import { errorResponse, json } from "@/lib/api/http";
import { LocationsUnavailable, meta } from "./server";

/** Location data changes only when re-seeded — let browsers and CDNs cache it. */
const CACHE = { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" };

export async function respond(run: () => Promise<object | null>, notFound: string) {
  try {
    const m = await meta();
    const body = await run();
    if (!body) return json({ error: notFound }, 404);
    return json({ ...body, source: { name: m.source.name, snapshot: m.source.observedOn, licence: m.source.licence } }, { headers: CACHE });
  } catch (err) {
    if (err instanceof LocationsUnavailable) return json({ error: err.message }, 503);
    return errorResponse(err);
  }
}
