"use client";

import * as React from "react";
import { I18nProvider } from "@/lib/i18n/context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlossaryProvider } from "@/components/glossary/glossary-provider";
import { SelectedParcelProvider } from "@/lib/parcel/context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <TooltipProvider delayDuration={200}>
        <SelectedParcelProvider>
          <GlossaryProvider>{children}</GlossaryProvider>
        </SelectedParcelProvider>
      </TooltipProvider>
    </I18nProvider>
  );
}
