"use client";

import * as React from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { StateLandRules, StateLandRulesFile } from "@/lib/state-rules/types";
import { useStateRules } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import { BuyerEligibilityChecker } from "./buyer-eligibility-checker";
import { LocalComplianceCard } from "./local-compliance-card";
import { fill } from "./ui";

/** Slide-over with the eligibility checker on top and the full state rulebook below. */
export function StateRulesDrawer({ rules, file, open, onOpenChange }: { rules: StateLandRules; file: StateLandRulesFile; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-5 sm:max-w-xl sm:p-6">
        <SheetTitle>{fill(t("sr.drawerTitle"), { state: rules.stateName })}</SheetTitle>
        <SheetDescription>{t("sr.drawerBlurb")}</SheetDescription>
        <div className="mt-4 space-y-5">
          <BuyerEligibilityChecker rules={rules} general={file.general} idPrefix="drawer-elig" />
          <LocalComplianceCard rules={rules} disclaimer={file.disclaimer} guideHref={`/state-rules?state=${rules.stateCode}`} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Drop-in panel for any screen that knows the selected state: a compact
 * compliance card that opens the drawer. Renders nothing until a state is chosen.
 */
export function StateRulesPanel({ stateCode, className }: { stateCode: number | null; className?: string }) {
  const { rules, file } = useStateRules(stateCode);
  const [open, setOpen] = React.useState(false);
  if (!rules || !file) return null;
  return (
    <>
      <LocalComplianceCard rules={rules} disclaimer={file.disclaimer} variant="compact" onCheck={() => setOpen(true)} guideHref={`/state-rules?state=${rules.stateCode}`} className={className} />
      <StateRulesDrawer rules={rules} file={file} open={open} onOpenChange={setOpen} />
    </>
  );
}
