"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, MapPin, Scale } from "lucide-react";
import { Combobox } from "@/components/locations/combobox";
import { useStateRulesFile } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import { parcelPlace, useSelectedParcel } from "@/lib/parcel/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { BuyerEligibilityChecker } from "./buyer-eligibility-checker";
import { LocalComplianceCard } from "./local-compliance-card";
import { fill } from "./ui";
import { cn } from "@/lib/utils";

const PINNED = [27, 29];

/** /state-rules — pick any State / UT, run the eligibility checker, read the rulebook. */
export function StateRulesGuide({ initialState }: { initialState?: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const file = useStateRulesFile();
  const { parcel, ready } = useSelectedParcel();
  const [code, setCode] = React.useState<number | null>(initialState ?? null);
  // No ?state: follow the active plot, else start on Maharashtra.
  React.useEffect(() => {
    if (initialState != null || !ready) return;
    setCode((c) => c ?? parcel?.stateCode ?? 27);
  }, [initialState, ready, parcel]);

  const pick = (c: number | null) => {
    setCode(c);
    if (c != null) router.replace(`${pathname}?state=${c}`);
  };

  const options = React.useMemo(() => {
    if (!file) return [];
    const opt = (s: (typeof file.states)[number], group: string) => ({
      value: s.stateCode,
      label: s.stateName,
      sub: s.localName,
      badge: s.type === "UT" ? "UT" : undefined,
      hint: t(`sr.status.${s.agriculturistRestriction.status}` as DictKey),
      group,
    });
    return [
      ...file.states.filter((s) => PINNED.includes(s.stateCode)).map((s) => opt(s, t("sr.coverage.DETAILED"))),
      ...file.states.map((s) => opt(s, t("loc.allGroup"))),
    ];
  }, [file, t]);

  const rules = file?.states.find((s) => s.stateCode === code) ?? null;

  return (
    <div className="container py-8">
      <p className="eyebrow flex items-center gap-2">
        <Scale className="size-4" aria-hidden /> {t("sr.cardEyebrow")}
      </p>
      <h1 className="mt-1.5 text-3xl font-extrabold text-brand-900 sm:text-4xl">{t("sr.title")}</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">{t("sr.pageBlurb")}</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-sm">
          <label htmlFor="sr-state" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("sr.pickState")}
          </label>
          <Combobox
            id="sr-state"
            label={t("sr.pickState")}
            options={options}
            value={code}
            onChange={pick}
            loading={!file}
            placeholder={t("loc.search")}
            emptyText={t("loc.noMatch")}
            moreText={(n, total) => fill(t("loc.showing"), { n, total })}
            clearLabel={t("loc.clear")}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("loc.hubs")}>
          {file?.states
            .filter((s) => PINNED.includes(s.stateCode))
            .map((s) => (
              <button
                key={s.stateCode}
                type="button"
                aria-pressed={code === s.stateCode}
                onClick={() => pick(s.stateCode)}
                className={cn(
                  "inline-flex h-9 items-center gap-1 rounded-full border px-3 text-sm font-medium transition",
                  code === s.stateCode ? "border-brand-700 bg-brand-800 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-brand-50",
                )}
              >
                <MapPin className="size-3.5" aria-hidden /> {s.stateName}
              </button>
            ))}
          {parcel && !PINNED.includes(parcel.stateCode) && (
            <button
              type="button"
              aria-pressed={code === parcel.stateCode}
              onClick={() => pick(parcel.stateCode)}
              className={cn(
                "inline-flex h-9 items-center gap-1 rounded-full border px-3 text-sm font-medium transition",
                code === parcel.stateCode ? "border-brand-700 bg-brand-800 text-white" : "border-brand-300 bg-brand-50 text-brand-800 hover:bg-brand-100",
              )}
            >
              <MapPin className="size-3.5" aria-hidden /> {parcel.stateName}
            </button>
          )}
        </div>
      </div>
      {parcel && code === parcel.stateCode && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800">
          <MapPin className="size-3.5" /> {fill(t("sr.forActive"), { place: parcelPlace(parcel, "short") })}
        </p>
      )}

      {!file ? (
        <p className="mt-10 flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {t("loc.loading")}
        </p>
      ) : rules ? (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <section aria-labelledby="sr-check-h" className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 lg:sticky lg:top-28">
            <h2 id="sr-check-h" className="mb-3 text-lg font-bold text-brand-900">
              {fill(t("sr.drawerTitle"), { state: rules.stateName })}
            </h2>
            <BuyerEligibilityChecker key={rules.stateCode} rules={rules} general={file.general} />
          </section>
          <div className="space-y-3">
            <LocalComplianceCard rules={rules} disclaimer={file.disclaimer} />
            {rules.rulePack && (
              <p className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-xs text-brand-800">
                {fill(t("sr.recordLevel"), { state: rules.stateName, pack: `${rules.rulePack}` })}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
