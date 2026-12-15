import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env, IntegrationError } from "@/lib/server/env";

/**
 * Digio: DigiLocker / Aadhaar eKYC and Aadhaar eSign (a CCA-licensed ESP).
 * Sandbox: https://ext.digio.in  ·  Production: https://api.digio.in
 * Endpoint paths follow Digio's published docs; re-check them against your
 * account's API docs when you get sandbox credentials.
 *
 * DPDP / UIDAI: never store full Aadhaar numbers. Keep only the Digio request id,
 * status and the masked Aadhaar Digio returns.
 */
async function digio<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!env.DIGIO_CLIENT_ID || !env.DIGIO_CLIENT_SECRET) throw new IntegrationError("Digio is not configured", 503);
  const auth = Buffer.from(`${env.DIGIO_CLIENT_ID}:${env.DIGIO_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(env.DIGIO_BASE_URL + path, {
    ...init,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new IntegrationError(`Digio: ${body.message ?? res.statusText}`);
  return body;
}

export interface KycRequest {
  id: string; // KID...
  status: string;
  access_token?: { id: string; valid_till?: string };
}

/**
 * Start a KYC journey (DigiLocker / Aadhaar, as set up in the Digio template).
 * The buyer finishes it in Digio's web SDK using the returned id + access token.
 */
export function startKyc(input: { phoneOrEmail: string; name?: string; reference: string }) {
  if (!env.DIGIO_KYC_TEMPLATE) throw new IntegrationError("DIGIO_KYC_TEMPLATE is not set", 503);
  return digio<KycRequest>("/client/kyc/v2/request/with_template", {
    method: "POST",
    body: JSON.stringify({
      customer_identifier: input.phoneOrEmail,
      customer_name: input.name,
      template_name: env.DIGIO_KYC_TEMPLATE,
      notify_customer: false,
      generate_access_token: true,
      transaction_id: input.reference,
    }),
  });
}

export function kycStatus(requestId: string) {
  return digio<{ id: string; status: "requested" | "approval_pending" | "approved" | "rejected" }>(`/client/kyc/v2/${encodeURIComponent(requestId)}/response`, {
    method: "POST",
  });
}

/**
 * Send a PDF (e.g. the advocate's Title Certificate or a sale agreement) for
 * Aadhaar eSign. `fileBase64` is the PDF; signers sign by OTP on their Aadhaar mobile.
 */
export function createEsign(input: { fileName: string; fileBase64: string; signers: { identifier: string; name: string; reason: string }[] }) {
  return digio<{ id: string; signing_parties: { identifier: string; status: string }[] }>("/v2/client/document/uploadpdf", {
    method: "POST",
    body: JSON.stringify({
      file_name: input.fileName,
      file_data: input.fileBase64,
      signers: input.signers.map((s) => ({ ...s, sign_type: "aadhaar" })),
      expire_in_days: 10,
      display_on_page: "last",
      notify_signers: true,
    }),
  });
}

export function esignStatus(documentId: string) {
  return digio<{ id: string; agreement_status: string }>(`/v2/client/document/${encodeURIComponent(documentId)}`);
}

/** Verify Digio webhook signature (HMAC-SHA256 of the raw body with your webhook secret). */
export function verifyDigioWebhook(rawBody: string, signature: string | null): boolean {
  if (!env.DIGIO_WEBHOOK_SECRET || !signature) return false;
  const expected = createHmac("sha256", env.DIGIO_WEBHOOK_SECRET).update(rawBody).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
