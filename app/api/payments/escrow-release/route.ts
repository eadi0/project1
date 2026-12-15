import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { handle, HttpError, requireSession } from "@/lib/server/api";
import { getOrder } from "@/lib/store/orders";
import { escrowStatus } from "@/lib/deal/escrow";
import { orderTransfers, releaseTransfer, reverseTransfer } from "@/lib/server/payments/razorpay";
import { linkForOrder } from "@/lib/server/payments/ledger";

const Body = z.object({ orderId: z.string().min(1).max(40), action: z.enum(["RELEASE", "REFUND"]) });

/**
 * POST /api/payments/escrow-release — ADMIN only.
 * RELEASE pays the seller only when every milestone gate is TRUE.
 * REFUND returns the token when the advocate's certificate is a Red Flag.
 */
export const POST = handle(async (req: Request) => {
  await requireSession(["ADMIN"]);
  const { orderId, action } = Body.parse(await readJson(req, 1024));
  const order = getOrder(orderId);
  if (!order) throw new HttpError("Order not found", 404);
  const status = escrowStatus(order);
  if (action === "RELEASE" && status.state !== "RELEASED") throw new HttpError("Not all escrow gates are met yet", 409);
  if (action === "REFUND" && status.state !== "REFUND_ELIGIBLE") throw new HttpError("This order is not eligible for an escrow refund", 409);

  const link = await linkForOrder(orderId);
  if (!link || link.status !== "CAPTURED" || link.escrowPaise <= 0) throw new HttpError("No captured escrow payment for this order", 409);
  const { items } = await orderTransfers(link.rzpOrderId);
  const held = items.filter((t) => t.on_hold);
  for (const t of held) {
    if (action === "RELEASE") await releaseTransfer(t.id);
    else await reverseTransfer(t.id);
  }
  return json({ ok: true, transfers: held.length });
});
