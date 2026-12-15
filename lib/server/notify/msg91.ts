import "server-only";
import { env, IntegrationError } from "@/lib/server/env";

/**
 * MSG91 (India): SMS OTP, transactional SMS (Flow) and WhatsApp.
 * SMS to Indian numbers needs DLT-registered templates; create them in the
 * MSG91 panel and paste their IDs into the env vars.
 * Docs: https://docs.msg91.com
 */
const BASE = "https://control.msg91.com/api/v5";

/** MSG91 wants the number without "+", e.g. 919876543210. */
const msisdn = (e164: string) => e164.replace(/^\+/, "");

async function call(path: string, init: RequestInit & { query?: Record<string, string> } = {}) {
  if (!env.MSG91_AUTH_KEY) throw new IntegrationError("MSG91 is not configured", 503);
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    ...init,
    headers: { authkey: env.MSG91_AUTH_KEY, "Content-Type": "application/json", accept: "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as { type?: string; message?: string };
  if (!res.ok || body.type === "error") throw new IntegrationError(`MSG91: ${body.message ?? res.statusText}`);
  return body;
}

/** Ask MSG91 to generate and send an OTP to this number. */
export async function sendOtp(phoneE164: string) {
  await call("/otp", {
    method: "POST",
    query: { template_id: env.MSG91_OTP_TEMPLATE_ID ?? "", mobile: msisdn(phoneE164), otp_length: "6", otp_expiry: "5" },
  });
}

/** Returns true when the code matches the OTP MSG91 sent. */
export async function verifyOtp(phoneE164: string, code: string): Promise<boolean> {
  try {
    await call("/otp/verify", { method: "GET", query: { mobile: msisdn(phoneE164), otp: code } });
    return true;
  } catch (e) {
    if (e instanceof IntegrationError) return false;
    throw e;
  }
}

/** Transactional SMS through a DLT-approved Flow template. `vars` fill the template's ##var## slots. */
export async function sendSms(phoneE164: string, vars: Record<string, string>, flowId = env.MSG91_SMS_FLOW_ID) {
  if (!flowId) throw new IntegrationError("MSG91_SMS_FLOW_ID is not set", 503);
  await call("/flow", { method: "POST", body: JSON.stringify({ template_id: flowId, short_url: "0", recipients: [{ mobiles: msisdn(phoneE164), ...vars }] }) });
}

/** WhatsApp template message (template must be approved by Meta in the MSG91 panel). */
export async function sendWhatsApp(phoneE164: string, template: string, params: string[], lang = "en") {
  if (!env.MSG91_WHATSAPP_NUMBER) throw new IntegrationError("MSG91_WHATSAPP_NUMBER is not set", 503);
  const components = Object.fromEntries(params.map((p, i) => [`body_${i + 1}`, { type: "text", value: p }]));
  await call("/whatsapp/whatsapp-outbound-message/bulk/", {
    method: "POST",
    body: JSON.stringify({
      integrated_number: env.MSG91_WHATSAPP_NUMBER,
      content_type: "template",
      payload: {
        messaging_product: "whatsapp",
        type: "template",
        template: {
          name: template,
          language: { code: lang, policy: "deterministic" },
          namespace: env.MSG91_WHATSAPP_NAMESPACE,
          to_and_components: [{ to: [msisdn(phoneE164)], components }],
        },
      },
    }),
  });
}
