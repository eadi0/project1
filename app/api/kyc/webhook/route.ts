import { eq } from "drizzle-orm";
import { json } from "@/lib/api/http";
import { verifyDigioWebhook } from "@/lib/server/kyc/digio";
import { db, schema } from "@/lib/server/db/client";

const STATUS = { approved: "APPROVED", rejected: "REJECTED", approval_pending: "APPROVAL_PENDING", requested: "REQUESTED" } as const;

/**
 * POST /api/kyc/webhook — Digio KYC / eSign status callbacks.
 * Configure the URL and secret in the Digio dashboard. Only ids and statuses are
 * stored; Aadhaar data is never persisted.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return json({ error: "Too large" }, 413);
  if (!verifyDigioWebhook(raw, req.headers.get("x-digio-checksum"))) return json({ error: "Bad signature" }, 401);
  const evt = JSON.parse(raw) as { entities?: string[]; payload?: { kyc_request?: { id: string; status: keyof typeof STATUS } } };
  const k = evt.payload?.kyc_request;
  const d = db();
  if (k && d && STATUS[k.status]) {
    await d.update(schema.users).set({ kycStatus: STATUS[k.status] }).where(eq(schema.users.kycRequestId, k.id));
  }
  return json({ ok: true });
}
