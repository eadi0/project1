/**
 * Browser-side monitoring, loaded before the app becomes interactive.
 * - Sentry: error tracking (only when NEXT_PUBLIC_SENTRY_DSN is set). No personal data is sent.
 * - PostHog: product analytics (only when NEXT_PUBLIC_POSTHOG_KEY is set). Starts OPTED OUT and
 *   only captures after the visitor accepts in the consent banner (DPDP Act: consent first).
 */
import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
  });
}

const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
if (phKey) {
  try {
    posthog.init(phKey, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
      opt_out_capturing_by_default: true,
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      mask_all_text: false,
      mask_all_element_attributes: false,
      session_recording: { maskAllInputs: true },
    });
  } catch {
    /* analytics must never break the app */
  }
}

export const onRouterTransitionStart = dsn ? Sentry.captureRouterTransitionStart : undefined;
