# Connecting the real services

The app runs fine with **no keys at all** (demo mode). Each service below switches on as soon as its keys are added in
**Vercel → Project → Settings → Environment Variables** (and in `.env.local` for local dev). The full list of variable
names is in [`.env.example`](../.env.example). After adding keys, redeploy. Log in with a phone listed in `ADMIN_PHONES`
and open `/admin` to see which services are connected.

Pick **Mumbai / ap-south-1** wherever a region is offered, so Indian users' data stays in India (DPDP Act 2023).

| # | Service | What it powers | Sign up | Env vars |
|---|---|---|---|---|
| 1 | **Secrets** (no account) | Login sessions, certificate seals | Run `openssl rand -base64 48` twice | `AUTH_SECRET`, `CERT_SIGNING_SECRET`, `ADMIN_PHONES` |
| 2 | **AWS** | Database (RDS Postgres + PostGIS), deed storage (S3), email (SES) | aws.amazon.com, region `ap-south-1` | `DATABASE_URL`, `AWS_*`, `S3_*`, `SES_FROM_EMAIL` |
| 3 | **Upstash Redis** | Caching, OTP storage, rate limiting | upstash.com, region Mumbai | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| 4 | **MSG91** | SMS OTP login, SMS + WhatsApp alerts | msg91.com (needs DLT registration via Jio/Vodafone/Airtel DLT portal) | `MSG91_*` |
| 5 | **Razorpay** | Payments, escrow via Route | razorpay.com (start with test keys; ask Razorpay to enable **Route**) | `RAZORPAY_*` |
| 6 | **Digio** | DigiLocker / Aadhaar eKYC, Aadhaar eSign | digio.in (business onboarding, sandbox first) | `DIGIO_*` |
| 7 | **Algolia** | Fast plot search + filters | algolia.com | `ALGOLIA_*` then run `npm run search:index` |
| 8 | **Mapbox** | Licensed satellite + street maps | mapbox.com (restrict token to your domain) | `NEXT_PUBLIC_MAPBOX_TOKEN` |
| 9 | **PostHog** | Product analytics (opt-in banner) | posthog.com | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` |
| 10 | **Sentry** | Error alerts | sentry.io (Next.js project) | `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` |
| 11 | **Cloudflare** | WAF, DDoS protection, CDN, HTTPS | cloudflare.com | none (DNS setup, see below) |

## Step notes

**Database (AWS RDS).** Create a PostgreSQL 16+ instance in `ap-south-1`, enable encryption at rest, then run
`npm run db:migrate` with `DATABASE_URL` set. The first migration enables the `postgis` extension and creates
`users`, `parcels` (with PostGIS geometry + spatial indexes), `orders`, `payments`, `documents`, `consents` and
`audit_logs`. Put RDS Proxy in front of it, because Vercel functions open many short connections.
Orders are still served from the in-memory store (`lib/store/orders.ts`); moving them onto these tables is the next step.

**S3 bucket.** Private bucket, "Block all public access" on, default encryption SSE-KMS, versioning on.
CORS: allow `PUT` and `GET` from your domain only. The app hands out 5-minute upload links (`/api/uploads/presign`).

**Razorpay.** Webhook URL: `https://<your-domain>/api/payments/webhook` with events `payment.captured`, `payment.failed`.
For escrow, create a Linked Account under Route and put its `acc_...` id in `RAZORPAY_ESCROW_ACCOUNT_ID`.
Holding a buyer's token money is regulated: get Razorpay's written approval for this use case and a lawyer's sign-off
before taking real money.

**Digio.** Create a KYC template with DigiLocker / Aadhaar in the Digio dashboard and put its name in
`DIGIO_KYC_TEMPLATE`. Webhook URL: `https://<your-domain>/api/kyc/webhook`. Check the endpoint paths in
`lib/server/kyc/digio.ts` against the API docs Digio gives you with sandbox access. Never store full Aadhaar numbers.

**MSG91.** Register as a Principal Entity on a DLT portal, register the OTP and alert SMS templates, then add them
in MSG91. WhatsApp templates need Meta approval in the MSG91 panel.

**Cloudflare.** Add your domain to Cloudflare and point the DNS record at Vercel (`CNAME cname.vercel-dns.com`).
Set SSL/TLS mode to **Full (strict)**, turn on the managed WAF ruleset and Bot Fight Mode, and add a rate-limit rule
for `/api/auth/*`. The app also rate-limits on its own (Upstash).

**Content Security Policy.** It ships as *report-only*. After a week with no unexpected violations in the browser
console, rename the header in `next.config.ts` to `Content-Security-Policy` to enforce it.

## Choices made

- **Backend stays in Next.js API routes** rather than a separate NestJS or Django server. One codebase, one deploy on
  Vercel, and the functions run in Vercel's Mumbai region (`bom1`, set in `vercel.json`) next to AWS `ap-south-1`.
  A separate backend can be split out later if heavy background jobs need it.
- **Login is our own phone-OTP** (MSG91 + signed HttpOnly cookie) instead of Clerk/Auth0/Firebase: Indian SMS needs DLT
  templates anyway, it keeps user data in India, and avoids per-user auth fees.
- **Drizzle ORM** for Postgres/PostGIS, **Upstash** for serverless Redis, **Mapbox** for maps,
  **MSG91** for SMS/WhatsApp, **SES** for email, **Algolia** for search, **custom `/admin`** instead of Strapi.
