"use client";

import * as React from "react";
import { I18nProvider } from "@/lib/i18n/context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlossaryProvider } from "@/components/glossary/glossary-provider";
import { AnalyticsConsent } from "@/components/consent/analytics-consent";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <TooltipProvider delayDuration={200}>
        <GlossaryProvider>
          {children}
          <AnalyticsConsent />
        </GlossaryProvider>
      </TooltipProvider>
    </I18nProvider>
  );
}
