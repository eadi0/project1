"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Box, FileUp, GitFork, Globe2, Loader2, Lock, MapPin, Radar, ShieldCheck } from "lucide-react";
import { LocationSelector } from "@/components/locations/location-selector";
import { DocumentExtract } from "@/components/lookup/document-extract";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { MobileScreen, MobileTopBar } from "./mobile-shell";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { LIVE_STATES, QUICK_HUBS, type LocationSelection } from "@/lib/locations";
import { parcelFromRecord, useSelectedParcel } from "@/lib/parcel/context";
import { useStateTerminology } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { cn } from "@/lib/utils";

type Prefill = { stateCode: number; districtCode?: number | null; subDistrictCode?: number | null; villageCode?: number | null };

const PROTECTIONS: { key: string; icon: React.ComponentType<{ className?: string }>; tint: string; href: (id?: string) => string }[] = [
  { key: "boundary", icon: Box, tint: "bg-sky-100 text-sky-700", href: (id) => (id ? `/report/quick?id=${id}&tab=twin` : "/m/map") },
  { key: "family", icon: GitFork, tint: "bg-violet-100 text-violet-700", href: (id) => (id ? `/report/quick?id=${id}&tab=family` : "/m/map") },
  { key: "hazard", icon: Radar, tint: "bg-amber-100 text-amber-700", href: () => "/m/map?layer=flood" },
  { key: "escrow", icon: Lock, tint: "bg-emerald-100 text-[#0F5132]", href: () => "/m/tracker" },
  { key: "watchdog", icon: Globe2, tint: "bg-rose-100 text-rose-700", href: () => "/m/tracker" },
];

export function MobileHome() {
  const { t } = useI18n();
  const router = useRouter();
  const { parcel, ready, setParcel } = useSelectedParcel();

  const [prefill, setPrefill] = React.useState<Prefill | null>(null);
  const [seeded, setSeeded] = React.useState(false);
  const [selection, setSelection] = React.useState<LocationSelection | null>(null);
  const [stateCode, setStateCode] = React.useState<number | null>(null);
  const [survey, setSurvey] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [samples, setSamples] = React.useState<{ sel: LocationSelection; surveys: string[] } | null>(null);
  const [upload, setUpload] = React.useState(false);
  const terms = useStateTerminology(stateCode);

  // Start on the buyer's active plot, once storage has been read.
  React.useEffect(() => {
    if (!ready || seeded) return;
    setSeeded(true);
    if (parcel?.districtCode != null) {
      setPrefill({ stateCode: parcel.stateCode, districtCode: parcel.districtCode, subDistrictCode: parcel.subDistrictCode ?? null, villageCode: parcel.villageCode ?? null });
      setStateCode(parcel.stateCode);
      if (parcel.surveyNumber && parcel.villageCode != null) setSurvey(parcel.surveyNumber);
    }
  }, [ready, seeded, parcel]);

  const found = (r: LookupResponse) => {
    setParcel(parcelFromRecord(r.record, "lookup"));
    router.push(`/report/quick?id=${encodeURIComponent(r.record.id)}`);
  };

  const run = async (sel: LocationSelection | null, surveyText: string) => {
    setError(null);
    setSamples(null);
    const raw = surveyText.trim();
    // A 14-character ULPIN works on its own, without the cascade.
    if (raw && isValidUlpin(raw) && (!sel || !sel.villageCode)) {
      setBusy(true);
      try {
        const res = await fetch(`/api/lookup?mode=ulpin&ulpin=${normaliseUlpin(raw)}`);
        const body = await res.json();
        if (res.ok) return found(body as LookupResponse);
        setError((body as { error?: string }).error ?? `HTTP ${res.status}`);
      } catch (e) {
        setError((e as Error).message);
      }
      setBusy(false);
      return;
    }
    if (!sel || !raw) {
      setError(`${t("home.fillIn")}: ${!sel ? [t("loc.state"), t("loc.district"), t("loc.village")].join(", ") : t("m.home.surveyOrUlpin")}`);
      return;
    }
    if (sel.villageCode == null) {
      setError(LIVE_STATES.has(sel.stateCode) ? t("m.home.notInRegistry") : t("loc.notLive").replace(/\{state\}/g, sel.stateName));
      return;
    }
    setBusy(true);
    try {
      const qs = new URLSearchParams({ mode: "lgd", state: String(sel.stateCode), village: String(sel.villageCode), survey: raw });
      const res = await fetch(`/api/lookup?${qs}`);
      const body = await res.json();
      if (res.ok) return found(body as LookupResponse);
      const miss = body as { error?: string; villageSurveys?: { survey: string }[] };
      setError(miss.error ?? `HTTP ${res.status}`);
      if (miss.villageSurveys?.length) setSamples({ sel, surveys: miss.villageSurveys.map((v) => v.survey) });
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const pickHub = (key: "pune" | "blr-urban") => {
    const hub = QUICK_HUBS.find((h) => h.key === key)!;
    setPrefill({ stateCode: hub.stateCode, districtCode: hub.districtCode });
    setStateCode(hub.stateCode);
    setSurvey("");
    setError(null);
    setSamples(null);
    requestAnimationFrame(() => document.getElementById("mlgd-sub")?.focus());
  };

  const pill = "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:border-[#0F5132]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40";

  return (
    <MobileScreen>
      <MobileTopBar />

      <section aria-labelledby="m-hero" className="mx-4 mt-2 rounded-3xl bg-[#0F5132] px-4 pb-4 pt-5 shadow-[0_14px_30px_-14px_rgba(15,81,50,0.55)]">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-200">
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden /> {t("m.hero.live")}
        </p>
        <h1 id="m-hero" className="mt-2 font-display text-[25px] font-extrabold leading-[1.15] tracking-tight text-white">
          {t("m.hero.title")}
        </h1>
        <p className="mb-3.5 mt-1 text-[13px] leading-snug text-emerald-100">{t("m.hero.sub")}</p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void run(selection, survey);
          }}
          className="space-y-3 rounded-[18px] bg-white p-3.5 text-[#0F172A]"
        >
          {seeded && (
            <LocationSelector
              key={prefill ? `p-${prefill.stateCode}-${prefill.districtCode}-${prefill.subDistrictCode ?? ""}-${prefill.villageCode ?? ""}` : "blank"}
              initial={prefill ?? undefined}
              onChange={(s) => {
                setSelection(s);
                setError(null);
              }}
              onStateChange={setStateCode}
              survey={survey}
              onSurveyChange={setSurvey}
              dense
              compact
              idPrefix="mlgd"
            />
          )}
          <p className="text-xs text-slate-600">{t("m.home.ulpinHint")}</p>
          <button
            type="submit"
            disabled={busy}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#0F5132] text-base font-bold text-white transition hover:bg-[#0B3D26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/50 focus-visible:ring-offset-2 disabled:opacity-80"
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ShieldCheck className="size-5" />}
            {t("m.hero.run")}
          </button>
          {terms.isLocal && <p className="text-center text-xs text-slate-600">{terms.verifyLabel}</p>}
          {error && (
            <div role="alert" className="space-y-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              <p>{error}</p>
              {samples && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700">
                  {t("loc.samplesHere")}
                  {samples.surveys.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSurvey(s);
                        void run({ ...samples.sel, surveyNumber: s }, s);
                      }}
                      className="num rounded-md border border-emerald-200 bg-white px-1.5 py-0.5 font-semibold text-[#0F5132]"
                    >
                      {s}
                    </button>
                  ))}
                </p>
              )}
            </div>
          )}
          <p className="text-center text-[11.5px] text-slate-600">{t("m.hero.note")}</p>
        </form>
      </section>

      <nav aria-label={t("m.quick")} className="flex gap-2 overflow-x-auto px-4 pb-1 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" onClick={() => pickHub("pune")} className={pill}>
          <span className="size-2 rounded-full bg-[#0F5132]" aria-hidden /> {t("m.hub.pune")}
        </button>
        <button type="button" onClick={() => pickHub("blr-urban")} className={pill}>
          <span className="size-2 rounded-full bg-[#0F5132]" aria-hidden /> {t("m.hub.blr")}
        </button>
        <Link href="/m/rules" className={pill}>
          <MapPin className="size-4 text-slate-500" /> {t("m.allStates")}
        </Link>
        <button type="button" onClick={() => setUpload(true)} className={pill}>
          <FileUp className="size-4 text-[#B45309]" /> {t("m.upload")}
        </button>
      </nav>

      <section aria-labelledby="m-prot" className="px-4 pt-[18px]">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 id="m-prot" className="font-display text-lg font-bold tracking-tight">
            {t("m.prot.title")}
          </h2>
          <Link href="/m/tracker" className="text-[13px] font-semibold text-[#0F5132] hover:underline">
            {t("m.prot.tracker")} <ArrowRight className="inline size-3.5" />
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2.5">
          {PROTECTIONS.map((p, i) => {
            const Icon = p.icon;
            const wide = i === PROTECTIONS.length - 1;
            return (
              <li key={p.key} className={cn(wide && "col-span-2")}>
                <Link
                  href={p.href(parcel?.recordId)}
                  className={cn(
                    "flex h-full gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.18)] transition hover:border-[#0F5132]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40",
                    wide ? "flex-row items-center" : "flex-col",
                  )}
                >
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", p.tint)}>
                    <Icon className="size-[21px]" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-bold leading-snug">{t(`m.prot.${p.key}.title` as DictKey)}</span>
                    <span className="text-xs leading-snug text-slate-600">{t(`m.prot.${p.key}.body` as DictKey)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mx-4 mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs leading-snug text-slate-600">
        <ShieldCheck className="size-5 shrink-0 text-[#0F5132]" />
        <span>
          <strong className="text-[#0F172A]">{t("m.trust.lead")}</strong> {t("m.trust.body")}
        </span>
      </p>

      <Sheet open={upload} onOpenChange={setUpload}>
        <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-3xl">
          <div className="pr-8">
            <SheetTitle className="font-display text-[#0F172A]">{t("m.upload")}</SheetTitle>
            <SheetDescription>{t("m.upload.sub")}</SheetDescription>
          </div>
          <DocumentExtract dock />
        </SheetContent>
      </Sheet>
    </MobileScreen>
  );
}
