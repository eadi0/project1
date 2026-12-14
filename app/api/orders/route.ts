import { z } from "zod";
import { errorResponse, json, readJson } from "@/lib/api/http";
import { createOrder, listOrders } from "@/lib/store/orders";

const Body = z.object({
  recordId: z.string().min(1).max(80),
  products: z.array(z.enum(["TITLE_REPORT_30Y", "GROUND_SURVEY"])).min(1).max(2),
  buyer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^\+?[0-9\s-]{10,16}$/, "Enter a valid mobile number"),
    email: z.string().trim().email().max(120),
  }),
  consent: z.object({
    purposes: z.array(z.string().max(60)).max(10),
    declined: z.array(z.string().max(60)).max(10),
  }),
  /** Optional token amount to hold in milestone escrow (₹). */
  escrowTokenAmount: z.number().int().min(0).max(100_000_000).optional(),
});

/** GET /api/orders — list orders (buyer & partner views share this in the demo). */
export async function GET() {
  return json({ orders: listOrders() });
}

/** POST /api/orders — place a due-diligence order (payment simulated in test mode). */
export async function POST(req: Request) {
  try {
    const body = Body.parse(await readJson(req));
    const order = createOrder({ ...body, products: Array.from(new Set(body.products)) });
    return json({ order }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
