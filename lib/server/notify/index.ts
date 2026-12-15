import "server-only";
import { integrations } from "@/lib/server/env";
import { sendSms, sendWhatsApp } from "./msg91";
import { sendEmail } from "./email";

export type Channel = "sms" | "whatsapp" | "email";

export interface Notice {
  phone?: string;
  email?: string;
  /** Plain-text message (email body / dev log). */
  text: string;
  subject?: string;
  /** Approved WhatsApp template name + its parameters. */
  whatsapp?: { template: string; params: string[]; lang?: string };
  /** Variables for the MSG91 SMS Flow template. */
  smsVars?: Record<string, string>;
}

/**
 * Fan a notice out to every channel that is configured. Never throws: a failed
 * channel is logged and reported so one outage doesn't block an order.
 */
export async function notify(n: Notice): Promise<Record<Channel, "sent" | "skipped" | "failed">> {
  const out: Record<Channel, "sent" | "skipped" | "failed"> = { sms: "skipped", whatsapp: "skipped", email: "skipped" };
  const tasks: Promise<void>[] = [];
  const run = (ch: Channel, p: () => Promise<void>) =>
    tasks.push(
      p().then(
        () => void (out[ch] = "sent"),
        (e) => {
          out[ch] = "failed";
          console.error(`[notify] ${ch} failed`, (e as Error).message);
        },
      ),
    );

  if (n.phone && n.smsVars && integrations.smsOtp) run("sms", () => sendSms(n.phone!, n.smsVars!));
  if (n.phone && n.whatsapp && integrations.whatsapp) run("whatsapp", () => sendWhatsApp(n.phone!, n.whatsapp!.template, n.whatsapp!.params, n.whatsapp!.lang));
  if (n.email && integrations.email) run("email", () => sendEmail(n.email!, n.subject ?? "ZameenCheck update", n.text));
  await Promise.all(tasks);

  if (Object.values(out).every((s) => s === "skipped")) console.info("[notify:demo]", n.subject ?? "", n.text);
  return out;
}
