import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { handle, HttpError, requireSession } from "@/lib/server/api";
import { verifyCheckoutSignature } from "@/lib/server/payments/razorpay";
import { markPayment } from "@/lib/server/payments/ledger";

const Body = z.object({
  razorpay_order_id: z.string().max(64),
  razorpay_payment_id: z.string().max(64),
  razorpay_signature: z.string().max(256),
});

/** POST /api/payments/verify — called by the browser after Checkout succeeds. The webhook is the final word. */
export const POST = handle(async (req: Request) => {
  await requireSession();
  const b = Body.parse(await readJson(req, 2048));
  if (!verifyCheckoutSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) {
    throw new HttpError("Payment signature did not match", 400);
  }
  await markPayment(b.razorpay_order_id, "CAPTURED", b.razorpay_payment_id);
  return json({ ok: true });
});
