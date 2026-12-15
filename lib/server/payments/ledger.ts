import "server-only";
import { eq } from "drizzle-orm";
import { kv } from "@/lib/server/redis";
import { db, schema } from "@/lib/server/db/client";

/**
 * Links our order ids to Razorpay order ids. Written to Postgres when configured
 * (source of truth) and to Redis/KV for fast lookups.
 */
export interface PaymentLink {
  zcOrderId: string;
  rzpOrderId: string;
  amountPaise: number;
  escrowPaise: number;
  status: "CREATED" | "CAPTURED" | "FAILED";
  paymentId?: string;
}

const TTL = 60 * 60 * 24 * 90;

export async function savePaymentLink(p: PaymentLink) {
  await Promise.all([kv.set(`pay:zc:${p.zcOrderId}`, p, TTL), kv.set(`pay:rzp:${p.rzpOrderId}`, p, TTL)]);
  const d = db();
  if (d) {
    await d
      .insert(schema.payments)
      .values({ providerOrderId: p.rzpOrderId, providerPaymentId: p.paymentId, amountPaise: p.amountPaise, escrow: p.escrowPaise > 0, status: p.status })
      .onConflictDoUpdate({ target: schema.payments.providerOrderId, set: { providerPaymentId: p.paymentId, status: p.status } });
  }
}

export const linkForOrder = (zcOrderId: string) => kv.get<PaymentLink>(`pay:zc:${zcOrderId}`);
export const linkForRzpOrder = (rzpOrderId: string) => kv.get<PaymentLink>(`pay:rzp:${rzpOrderId}`);

export async function markPayment(rzpOrderId: string, status: PaymentLink["status"], paymentId?: string) {
  const link = await linkForRzpOrder(rzpOrderId);
  if (link) await savePaymentLink({ ...link, status, paymentId: paymentId ?? link.paymentId });
  else {
    const d = db();
    if (d) await d.update(schema.payments).set({ status, providerPaymentId: paymentId }).where(eq(schema.payments.providerOrderId, rzpOrderId));
  }
}
