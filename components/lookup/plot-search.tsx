"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, FileUp, Fingerprint, Landmark, Loader2, Map as MapIcon, Search } from "lucide-react";
import { DocumentExtract } from "./document-extract";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Term } from "@/components/glossary/term";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { LocationSelector } from "@/components/locations/location-selector";
import { StateRulesPanel } from "@/components/state-rules/state-rules-drawer";
import { useStateTerminology } from "@/lib/state-rules/client";
import { LIVE_STATES, QUICK_HUBS, type LocationSelection } from "@/lib/locations";
import { consumeLookupPrefill, type LookupPrefill } from "@/lib/locations/prefill";
import { useSelectedParcel } from "@/lib/parcel/context";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import { useI18n } from "@/lib/i18n/context";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { cn } from "@/lib/utils";

export function PlotSearch({ packs, variant = "wide" }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; variant?: "wide" | "dock" }) {
  const { t, L } = useI18n();
  const router = useRouter();
  const go = React.useCallback((r: LookupResponse) => router.push(`/report/quick?id=${encodeURIComponent(r.record.id)}`), [router]);

  return (
    <Tabs defaultValue="hierarchy" className="w-full">
      <div className="grid h-11 w-full grid-cols-4 gap-1 rounded-xl bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/70">
        <TabsList className="col-span-3 grid h-9 grid-cols-3 gap-1 bg-transparent p-0">
          <TabsTrigger value="hierarchy" className="h-9 min-w-0 rounded-lg px-2 text-[13px] data-[state=active]:font-semibold">
            <Landmark /> <span className="hidden truncate sm:inline">{t("home.mode.hierarchy")}</span>
            <span className="sm:hidden">Gat No.</span>
          </TabsTrigger>
          <TabsTrigger value="ulpin" className="h-9 min-w-0 rounded-lg px-2 text-[13px] data-[state=active]:font-semibold">
            <Fingerprint /> <span className="hidden truncate sm:inline">{variant === "dock" ? t("home.ulpinLabel") : t("home.mode.ulpin")}</span>
            <span className="sm:hidden">ULPIN</span>
          </TabsTrigger>
          <TabsTrigger value="upload" className="h-9 min-w-0 rounded-lg px-2 text-[13px] data-[state=active]:font-semibold">
            <FileUp /> <span className="hidden truncate sm:inline">{t("doc.tab")}</span>
            <span className="sm:hidden">PDF</span>
          </TabsTrigger>
        </TabsList>
        {/* The map pin opens the full Land Map Explorer in pin-drop mode. */}
        <Link
          href="/map?focus=pin"
          title={t("map.home.blurb")}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-muted-foreground transition hover:bg-white hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0"
        >
          <MapIcon /> <span className="hidden truncate sm:inline">{t("home.mode.map")}</span>
          <span className="sm:hidden">Map</span>
          <ArrowUpRight className="hidden !size-3.5 opacity-60 sm:block" />
        </Link>
      </div>
      <TabsContent value="hierarchy">
        <LgdSearch onFound={go} dock={variant === "dock"} />
      </TabsContent>
      <TabsContent value="ulpin">
        <UlpinSearch onFound={go} dock={variant === "dock"} />
      </TabsContent>
      <TabsContent value="upload">
        <DocumentExtract dock={variant === "dock"} />
      </TabsContent>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        {t("home.recordsNote").replace("{portals}", packs.map((p) => `${p.terminology.landRecordsPortal.split(" (")[0]} (${L(p.terminology.recordOfRights)})`).join(" · "))}
      </p>
    </Tabs>
  );
}

interface LgdMiss {
  error: string;
  coverage?: "LIVE_STATE" | "NOT_YET";
  villageSurveys?: { id: string; survey: string }[];
}

/**
 * Pan-India search on official LGD codes. A hit opens the quick report; a miss
 * keeps the exact location (codes and all) on screen with honest coverage text.
 */
function LgdSearch({ onFound, dock }: { onFound: (r: LookupResponse) => void; dock: boolean }) {
  const { t } = useI18n();
  const [selection, setSelection] = React.useState<LocationSelection | null>(null);
  const [stateCode, setStateCode] = React.useState<number | null>(null);
  const terms = useStateTerminology(stateCode);
  const submitLabel = terms.isLocal ? t("sr.verify").replace("{ror}", terms.recordOfRights.short).replace("{mut}", terms.mutationRecord.short) : t("loc.check");
  const [survey, setSurvey] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [miss, setMiss] = React.useState<{ sel: LocationSelection; body: LgdMiss } | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  // A location handed over from the Land Map ("Run Plot Lookup") pre-fills the cascade once.
  const [prefill, setPrefill] = React.useState<LookupPrefill | null>(null);
  const { parcel, ready, setParcel } = useSelectedParcel();
  const seeded = React.useRef(false);
  // Otherwise the form starts on the app-wide active plot, so "Look up" keeps the buyer's place.
  React.useEffect(() => {
    if (!ready || seeded.current) return;
    seeded.current = true;
    if (prefill || !parcel || parcel.districtCode == null) return;
    setPrefill({ stateCode: parcel.stateCode, districtCode: parcel.districtCode, subDistrictCode: parcel.subDistrictCode ?? null, villageCode: parcel.villageCode ?? null });
    setStateCode(parcel.stateCode);
    if (parcel.surveyNumber && parcel.villageCode != null) setSurvey(parcel.surveyNumber);
  }, [ready, parcel, prefill]);
  // Every complete pick in the cascade becomes the active plot (debounced while typing the survey no.).
  React.useEffect(() => {
    if (!selection) return;
    const id = window.setTimeout(() => {
      const cur = parcelRef.current;
      const samePlace =
        cur && cur.stateCode === selection.stateCode && (cur.districtCode ?? null) === selection.districtCode && (cur.subDistrictCode ?? null) === selection.subDistrictCode && (cur.villageCode ?? null) === selection.villageCode;
      if (samePlace && (!selection.surveyNumber || selection.surveyNumber === cur?.surveyNumber)) return;
      setParcel({
        stateCode: selection.stateCode,
        stateName: selection.stateName,
        districtCode: selection.districtCode,
        districtName: selection.districtName,
        subDistrictCode: selection.subDistrictCode,
        subDistrictName: selection.subDistrictName || undefined,
        villageCode: selection.villageCode,
        villageName: selection.villageName || undefined,
        surveyNumber: selection.surveyNumber || undefined,
        source: "selector",
      });
    }, 800);
    return () => window.clearTimeout(id);
  }, [selection, setParcel]);
  const parcelRef = React.useRef(parcel);
  parcelRef.current = parcel;
  React.useEffect(() => {
    const p = consumeLookupPrefill();
    if (!p) return;
    seeded.current = true;
    setPrefill(p);
    setStateCode(p.stateCode);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => document.getElementById(p.villageCode ? "lgd-survey" : p.subDistrictCode ? "lgd-village" : p.districtCode ? "lgd-sub" : "lgd-district")?.focus({ preventScroll: true }), 450);
    });
  }, []);

  const onSelection = React.useCallback((s: LocationSelection | null) => {
    setSelection(s);
    setMiss(null);
    setError(null);
  }, []);

  const lookup = async (sel: LocationSelection) => {
    setLoading(true);
    setError(null);
    setMiss(null);
    try {
      if (sel.villageCode == null) {
        const live = LIVE_STATES.has(sel.stateCode);
        const error = live ? "This locality is not in the sample registry yet" : t("loc.notLive").replace(/\{state\}/g, sel.stateName);
        setMiss({ sel, body: { error, coverage: live ? "LIVE_STATE" : "NOT_YET" } });
        setLoading(false);
        return;
      }
      const qs = new URLSearchParams({ mode: "lgd", state: String(sel.stateCode), village: String(sel.villageCode), survey: sel.surveyNumber });
      const res = await fetch(`/api/lookup?${qs}`);
      const body = await res.json();
      if (res.ok) {
        onFound(body as LookupResponse);
        return; // keep the spinner while the report route loads
      }
      if (res.status === 404) setMiss({ sel, body: body as LgdMiss });
      else setError((body as LgdMiss).error ?? `HTTP ${res.status}`);
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selection || !selection.surveyNumber) {
      const missing = !selection ? [t("loc.state"), t("loc.district"), t("loc.village")] : [t("home.survey")];
      setError(`${t("home.fillIn")}: ${missing.join(", ")}`);
      return;
    }
    void lookup(selection);
  };

  const hub = miss && QUICK_HUBS.find((h) => h.districtCode === miss.sel.districtCode);

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
      <LocationSelector
        key={prefill ? `p-${prefill.stateCode}-${prefill.districtCode}-${prefill.subDistrictCode}-${prefill.villageCode}` : "blank"}
        initial={prefill ?? undefined}
        onChange={onSelection}
        onStateChange={setStateCode}
        survey={survey}
        onSurveyChange={setSurvey}
        dense={dock}
        idPrefix="lgd"
      />
      <Button type="submit" size="lg" disabled={loading} aria-disabled={!selection?.surveyNumber} className={cn(dock ? "h-12 w-full bg-brand-800 text-base hover:bg-brand-700" : "sm:float-right")}>
        {loading ? <Loader2 className="animate-spin" /> : <Search />} <span className="truncate">{submitLabel}</span>
      </Button>
      {error && <p className="clear-both rounded-md bg-flag-soft px-3 py-2 text-sm text-flag" role="alert">{error}</p>}
      {miss && (
        <div role="status" className="clear-both space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-800">{miss.body.error}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
            <dt className="text-muted-foreground">{t("loc.codes")}</dt>
            <dd className="num break-words text-slate-700">
              {miss.sel.stateName} {miss.sel.stateCode} › {miss.sel.districtName} {miss.sel.districtCode}
              {miss.sel.subDistrictCode != null && <> › {miss.sel.subDistrictName} {miss.sel.subDistrictCode}</>} › {miss.sel.villageName}
              {miss.sel.villageCode != null && <> {miss.sel.villageCode}</>}
              {miss.sel.surveyNumber && <> · {miss.sel.surveyNumber}</>}
            </dd>
          </dl>
          {!!miss.body.villageSurveys?.length && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">{t("loc.samplesHere")}</span>
              {miss.body.villageSurveys.map(({ survey: s }) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSurvey(s);
                    void lookup({ ...miss.sel, surveyNumber: s });
                  }}
                  className="num rounded border border-brand-200 bg-white px-1.5 py-0.5 font-medium text-brand-700 hover:bg-brand-50"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {hub && (
            <Link href={hub.stateCode === 29 ? "/map?focus=BLR" : "/map"} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 underline underline-offset-2">
              <MapIcon className="size-3.5" /> {t("loc.openMap").replace("{district}", hub.districtName)}
            </Link>
          )}
        </div>
      )}
      <StateRulesPanel stateCode={stateCode} className="clear-both" />
    </form>
  );
}

function UlpinSearch({ onFound, dock }: { onFound: (r: LookupResponse) => void; dock: boolean }) {
  const { t } = useI18n();
  const [value, setValue] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const norm = normaliseUlpin(value);
  const valid = isValidUlpin(value);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setError(t("home.ulpinHelp"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      onFound(await api<LookupResponse>(`/api/lookup?mode=ulpin&ulpin=${norm}`));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Label htmlFor="ulpin" className="flex items-center gap-1">
        {t("home.ulpinLabel")} — <Term id="ulpin" icon>Bhu-Aadhaar</Term>
      </Label>
      <div className={cn("flex flex-col gap-3", !dock && "sm:flex-row")}>
        <div className="relative flex-1">
          <Input
            id="ulpin"
            value={value}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
            maxLength={20}
            placeholder="MH25PN0WGH1123"
            className="num h-12 text-lg tracking-[0.18em]"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="ulpin-help"
          />
          <span className={cn("absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium num", valid ? "text-clear" : "text-muted-foreground")}>
            {norm.length}/14
          </span>
        </div>
        <Button type="submit" size="lg" className={cn("h-12", dock && "w-full bg-brand-800 text-base hover:bg-brand-700")} disabled={loading} aria-disabled={!valid}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />} {t("home.search")}
        </Button>
      </div>
      <p id="ulpin-help" className="text-xs text-muted-foreground">
        {t("home.ulpinHelp")} Try{" "}
        {["MH25PN1HJW0245", "KA20BU1CDP0453"].map((u, i) => (
          <React.Fragment key={u}>
            {i > 0 && " or "}
            <button type="button" className="num text-brand-600 underline underline-offset-2" onClick={() => setValue(u)}>
              {u}
            </button>
          </React.Fragment>
        ))}
        .
      </p>
      {error && <p className="rounded-md bg-flag-soft px-3 py-2 text-sm text-flag" role="alert">{error}</p>}
    </form>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
