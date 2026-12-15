import { z } from "zod";
import { json } from "@/lib/api/http";
import { handle, limit } from "@/lib/server/api";
import { searchParcels } from "@/lib/server/search/algolia";

const Query = z.object({
  q: z.string().max(100).default(""),
  state: z.string().max(4).optional(),
  district: z.string().max(60).optional(),
  landClass: z.string().max(30).optional(),
  minArea: z.coerce.number().min(0).optional(),
  maxArea: z.coerce.number().min(0).optional(),
  noLitigation: z.enum(["1", "true"]).optional(),
});

/** GET /api/search?q=&state=MH&district=Pune&landClass=&minArea=&maxArea=&noLitigation=1 */
export const GET = handle(async (req: Request) => {
  await limit(req, "api");
  const p = Query.parse(Object.fromEntries(new URL(req.url).searchParams));
  const res = await searchParcels(p.q, {
    stateCode: p.state,
    district: p.district,
    landClass: p.landClass,
    minAreaSqm: p.minArea,
    maxAreaSqm: p.maxArea,
    excludeLitigation: Boolean(p.noLitigation),
  });
  return json(res, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
});
