import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { assertCanAccessOrder, handle, HttpError, limit, requireSession } from "@/lib/server/api";
import { env } from "@/lib/server/env";
import { getOrder } from "@/lib/store/orders";
import { createOrder } from "@/lib/server/payments/razorpay";
import { savePaymentLink } from "@/lib/server/payments/ledger";

const Body = z.object({ orderId: z.string().min(1).max(40) });

/**
 * POST /api/payments/order — create a Razorpay order for a ZameenCheck order.
 * The amount always comes from the server-side order, never from the browser.
 * Returns what the Razorpay Checkout script needs.
 */
export const POST = handle(async (req: Request) => {
  const s = await requireSession();
  await limit(req, "api", s.sub);
  const { orderId } = Body.parse(await readJson(req, 1024));
  const order = getOrder(orderId);
  if (!order) throw new HttpError("Order not found", 404);
  assertCanAccessOrder(s, order);

  const feePaise = Math.round(order.amountPaid * 100);
  const escrowPaise = Math.round((order.escrow?.tokenAmount ?? 0) * 100);
  const rzp = await createOrder({ amountPaise: feePaise + escrowPaise, escrowPaise, receipt: order.id, notes: { zc_order: order.id } });
  await savePaymentLink({ zcOrderId: order.id, rzpOrderId: rzp.id, amountPaise: rzp.amount, escrowPaise, status: "CREATED" });

  return json({ keyId: env.RAZORPAY_KEY_ID, razorpayOrderId: rzp.id, amount: rzp.amount, currency: rzp.currency, name: "ZameenCheck", prefill: { contact: s.phone } });
});
