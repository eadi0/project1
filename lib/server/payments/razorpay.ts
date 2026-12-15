import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env, IntegrationError } from "@/lib/server/env";

/**
 * Razorpay (REST, no SDK). Escrow uses Razorpay Route: part of the payment is
 * transferred to a linked account with `on_hold: true` and released only when the
 * deal's milestone gates are all TRUE (see lib/deal/escrow.ts).
 * Docs: https://razorpay.com/docs/api/payments/route/
 *
 * NOTE: Holding a buyer's token money for a land deal is regulated. Before going
 * live, confirm with Razorpay (or a bank escrow partner) that your use case is
 * approved for Route on-hold transfers, and get legal sign-off.
 */
const BASE = "https://api.razorpay.com/v1";

async function rzp<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new IntegrationError("Razorpay is not configured", 503);
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) throw new IntegrationError(`Razorpay: ${body.error?.description ?? res.statusText}`);
  return body;
}

export interface RzpOrder {
  id: string;
  amount: number;
  currency: "INR";
  receipt?: string;
  status: string;
}

/** Create a checkout order. Amounts are in paise (₹1 = 100). */
export function createOrder(input: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
  /** Park this much in escrow on the linked account, on hold until released. */
  escrowPaise?: number;
}): Promise<RzpOrder> {
  const transfers =
    input.escrowPaise && input.escrowPaise > 0
      ? (() => {
          if (!env.RAZORPAY_ESCROW_ACCOUNT_ID) throw new IntegrationError("RAZORPAY_ESCROW_ACCOUNT_ID is not set", 503);
          return [{ account: env.RAZORPAY_ESCROW_ACCOUNT_ID, amount: input.escrowPaise, currency: "INR", on_hold: true, notes: input.notes ?? {} }];
        })()
      : undefined;
  return rzp<RzpOrder>("/orders", {
    method: "POST",
    body: JSON.stringify({ amount: input.amountPaise, currency: "INR", receipt: input.receipt.slice(0, 40), notes: input.notes, transfers }),
  });
}

/** Transfers created for an order (to find the escrow transfer id). */
export function orderTransfers(orderId: string) {
  return rzp<{ items: { id: string; amount: number; on_hold: boolean }[] }>(`/orders/${encodeURIComponent(orderId)}/transfers`);
}

/** Release escrow: lift the settlement hold on a Route transfer. */
export function releaseTransfer(transferId: string) {
  return rzp(`/transfers/${encodeURIComponent(transferId)}`, { method: "PATCH", body: JSON.stringify({ on_hold: false }) });
}

/** Refund escrow to the buyer: reverse the Route transfer (then refund the payment). */
export function reverseTransfer(transferId: string, amountPaise?: number) {
  return rzp(`/transfers/${encodeURIComponent(transferId)}/reversals`, { method: "POST", body: JSON.stringify(amountPaise ? { amount: amountPaise } : {}) });
}

function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "utf8"), bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Verify the signature Checkout returns after a successful payment. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const expected = createHmac("sha256", env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Verify an incoming webhook (X-Razorpay-Signature over the raw body). */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
