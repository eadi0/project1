import { json } from "@/lib/api/http";
import { verifyWebhookSignature } from "@/lib/server/payments/razorpay";
import { markPayment } from "@/lib/server/payments/ledger";
import { notify } from "@/lib/server/notify";
import { kv } from "@/lib/server/redis";

interface RzpEvent {
  event: string;
  payload?: { payment?: { entity?: { id: string; order_id: string; email?: string; contact?: string; amount: number } } };
}

/**
 * POST /api/payments/webhook — Razorpay server-to-server events.
 * Add this URL in Razorpay Dashboard → Webhooks with events payment.captured, payment.failed, transfer.processed.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return json({ error: "Too large" }, 413);
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) return json({ error: "Bad signature" }, 401);

  // Razorpay retries deliveries; process each event id once.
  const eventId = req.headers.get("x-razorpay-event-id");
  if (eventId) {
    if (await kv.get(`rzp:evt:${eventId}`)) return json({ ok: true, duplicate: true });
    await kv.set(`rzp:evt:${eventId}`, 1, 60 * 60 * 24 * 3);
  }

  const evt = JSON.parse(raw) as RzpEvent;
  const p = evt.payload?.payment?.entity;
  if (p && evt.event === "payment.captured") {
    await markPayment(p.order_id, "CAPTURED", p.id);
    await notify({
      phone: p.contact,
      email: p.email,
      subject: "Payment received — ZameenCheck",
      text: `We received your payment of ₹${(p.amount / 100).toLocaleString("en-IN")}. Your due-diligence order is now in progress.`,
      smsVars: { amount: String(p.amount / 100) },
    });
  } else if (p && evt.event === "payment.failed") {
    await markPayment(p.order_id, "FAILED", p.id);
  }
  return json({ ok: true });
}
