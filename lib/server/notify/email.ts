import "server-only";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { env, IntegrationError } from "@/lib/server/env";

const g = globalThis as unknown as { __zcSes?: SESv2Client };

function ses() {
  if (!env.SES_FROM_EMAIL || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) throw new IntegrationError("Amazon SES is not configured", 503);
  return (g.__zcSes ??= new SESv2Client({
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
  }));
}

/** Send a transactional email through Amazon SES (ap-south-1). */
export async function sendEmail(to: string, subject: string, text: string, html?: string) {
  await ses().send(
    new SendEmailCommand({
      FromEmailAddress: env.SES_FROM_EMAIL,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: { Text: { Data: text, Charset: "UTF-8" }, ...(html ? { Html: { Data: html, Charset: "UTF-8" } } : {}) },
        },
      },
    }),
  );
}
