"use client";

import * as React from "react";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";

/**
 * DPDP-style opt-in for analytics. Renders only when PostHog is configured and the
 * visitor hasn't chosen yet. Analytics stays off unless they press "Allow".
 */
export function AnalyticsConsent() {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    try {
      setOpen(!posthog.has_opted_in_capturing() && !posthog.has_opted_out_capturing());
    } catch {
      /* posthog not initialised */
    }
  }, []);

  if (!open) return null;
  const choose = (allow: boolean) => {
    if (allow) posthog.opt_in_capturing();
    else posthog.opt_out_capturing();
    setOpen(false);
  };
  return (
    <div role="dialog" aria-label="Analytics consent" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-lg border bg-card p-4 text-sm shadow-lg">
      <p className="text-foreground">
        May we collect anonymous usage data to improve ZameenCheck? We never sell it and you can change this any time.
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => choose(false)}>
          No thanks
        </Button>
        <Button size="sm" onClick={() => choose(true)}>
          Allow
        </Button>
      </div>
    </div>
  );
}
