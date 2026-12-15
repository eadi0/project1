import "server-only";
import { z } from "zod";

/**
 * Every third-party key is OPTIONAL. When a key is missing the matching feature
 * runs in "demo mode" (mock data / console output) so the app keeps working on
 * Vercel and locally without any accounts. Fill keys in from `.env.example`.
 */
const opt = z.string().trim().min(1).optional().catch(undefined);

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).catch("development"),
  APP_URL: z.string().url().optional().catch(undefined),

  // Sessions / signing
  AUTH_SECRET: opt,
  CERT_SIGNING_SECRET: opt,
  /** Comma-separated E.164 phone numbers that get the ADMIN role on login. */
  ADMIN_PHONES: opt,
  /** Comma-separated phone numbers for empanelled advocates / staff. */
  ADVOCATE_PHONES: opt,
  STAFF_PHONES: opt,

  // Database (Postgres + PostGIS, AWS RDS ap-south-1)
  DATABASE_URL: opt,

  // Redis (Upstash, Mumbai region)
  UPSTASH_REDIS_REST_URL: opt,
  UPSTASH_REDIS_REST_TOKEN: opt,

  // SMS / WhatsApp (MSG91)
  MSG91_AUTH_KEY: opt,
  MSG91_OTP_TEMPLATE_ID: opt,
  MSG91_SMS_FLOW_ID: opt,
  MSG91_WHATSAPP_NUMBER: opt,
  MSG91_WHATSAPP_NAMESPACE: opt,

  // Email (Amazon SES)
  SES_FROM_EMAIL: opt,

  // AWS (S3 + SES). On Vercel use an IAM user scoped to the bucket + SES.
  AWS_REGION: z.string().trim().min(1).catch("ap-south-1"),
  AWS_ACCESS_KEY_ID: opt,
  AWS_SECRET_ACCESS_KEY: opt,
  S3_BUCKET_DOCUMENTS: opt,
  S3_KMS_KEY_ID: opt,

  // Payments (Razorpay + Route for escrow)
  RAZORPAY_KEY_ID: opt,
  RAZORPAY_KEY_SECRET: opt,
  RAZORPAY_WEBHOOK_SECRET: opt,
  RAZORPAY_ESCROW_ACCOUNT_ID: opt,

  // KYC / eSign (Digio)
  DIGIO_CLIENT_ID: opt,
  DIGIO_CLIENT_SECRET: opt,
  DIGIO_BASE_URL: z.string().url().catch("https://ext.digio.in"),
  DIGIO_KYC_TEMPLATE: opt,
  DIGIO_WEBHOOK_SECRET: opt,

  // Search (Algolia)
  ALGOLIA_APP_ID: opt,
  ALGOLIA_ADMIN_KEY: opt,
  ALGOLIA_INDEX_PARCELS: z.string().trim().min(1).catch("zc_parcels"),
});

export const env = Env.parse(process.env);

const DEV_SECRET = "zameencheck-dev-only-secret-change-me-0123456789";

/** Secret for signing login sessions. Required in production; a fixed dev value otherwise. */
export function authSecret(): Uint8Array {
  const s = env.AUTH_SECRET;
  if (!s) {
    if (env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production") {
      throw new Error("AUTH_SECRET must be set in production");
    }
    return new TextEncoder().encode(DEV_SECRET);
  }
  return new TextEncoder().encode(s);
}

/** Which integrations have their keys filled in. Shown on /admin. */
export const integrations = {
  database: Boolean(env.DATABASE_URL),
  redis: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN),
  smsOtp: Boolean(env.MSG91_AUTH_KEY && env.MSG91_OTP_TEMPLATE_ID),
  whatsapp: Boolean(env.MSG91_AUTH_KEY && env.MSG91_WHATSAPP_NUMBER),
  email: Boolean(env.SES_FROM_EMAIL && env.AWS_ACCESS_KEY_ID),
  storage: Boolean(env.S3_BUCKET_DOCUMENTS && env.AWS_ACCESS_KEY_ID),
  payments: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
  escrow: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_ESCROW_ACCOUNT_ID),
  kyc: Boolean(env.DIGIO_CLIENT_ID && env.DIGIO_CLIENT_SECRET),
  search: Boolean(env.ALGOLIA_APP_ID && env.ALGOLIA_ADMIN_KEY),
  maps: Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN),
  analytics: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
  errorTracking: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
} as const;

export type IntegrationKey = keyof typeof integrations;

export class IntegrationError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}
