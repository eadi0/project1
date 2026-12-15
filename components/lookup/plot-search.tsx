"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Fingerprint, Landmark, Loader2, Map as MapIcon, Search } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Term } from "@/components/glossary/term";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import type { GeoNode } from "@/lib/data/land-records";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import { useI18n } from "@/lib/i18n/context";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { cn } from "@/lib/utils";

export function PlotSearch({ packs, upcoming, variant = "wide" }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; variant?: "wide" | "dock" }) {
  const { t, L } = useI18n();
  const router = useRouter();
  const go = React.useCallback((r: LookupResponse) => router.push(`/report/quick?id=${encodeURIComponent(r.record.id)}`), [router]);

  return (
    <Tabs defaultValue="hierarchy" className="w-full">
      <div className="grid h-11 w-full grid-cols-3 gap-1 rounded-xl bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/70">
        <TabsList className="col-span-2 grid h-9 grid-cols-2 gap-1 bg-transparent p-0">
          <TabsTrigger value="hierarchy" className="h-9 min-w-0 rounded-lg px-2 text-[13px] data-[state=active]:font-semibold">
            <Landmark /> <span className="hidden truncate sm:inline">{t("home.mode.hierarchy")}</span>
            <span className="sm:hidden">Gat No.</span>
          </TabsTrigger>
          <TabsTrigger value="ulpin" className="h-9 min-w-0 rounded-lg px-2 text-[13px] data-[state=active]:font-semibold">
            <Fingerprint /> <span className="hidden truncate sm:inline">{variant === "dock" ? t("home.ulpinLabel") : t("home.mode.ulpin")}</span>
            <span className="sm:hidden">ULPIN</span>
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
        <HierarchySearch packs={packs} upcoming={upcoming} onFound={go} dock={variant === "dock"} />
      </TabsContent>
      <TabsContent value="ulpin">
        <UlpinSearch onFound={go} dock={variant === "dock"} />
      </TabsContent>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Records are pulled from {packs.map((p) => p.terminology.landRecordsPortal.split(" (")[0]).join(" & ")} — {L(packs[0]?.terminology.recordOfRights)} /{" "}
        {L(packs[1]?.terminology.recordOfRights)}.
      </p>
    </Tabs>
  );
}

function HierarchySearch({ packs, upcoming, onFound, dock }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; onFound: (r: LookupResponse) => void; dock: boolean }) {
  const { t, L } = useI18n();
  const [state, setState] = React.useState(packs[0]?.stateCode ?? "MH");
  const [tree, setTree] = React.useState<GeoNode[]>([]);
  const [district, setDistrict] = React.useState("");
  const [taluka, setTaluka] = React.useState("");
  const [village, setVillage] = React.useState("");
  const [survey, setSurvey] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setDistrict("");
    setTaluka("");
    setVillage("");
    setSurvey("");
    api<{ districts: GeoNode[] }>(`/api/lookup?mode=geography&state=${state}`)
      .then((d) => {
        if (cancelled) return;
        setTree(d.districts);
        if (d.districts.length === 1) setDistrict(d.districts[0].name);
      })
      .catch(() => !cancelled && setTree([]));
    return () => {
      cancelled = true;
    };
  }, [state]);

  const talukas = tree.find((d) => d.name === district)?.children ?? [];
  const villages = talukas.find((x) => x.name === taluka)?.children ?? [];
  const surveys = villages.find((v) => v.name === village)?.children ?? [];
  const pack = packs.find((p) => p.stateCode === state);
  const canSubmit = district && taluka && village && survey.trim();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      const missing = [!district && t("home.district"), !taluka && t("home.taluka"), !village && t("home.village"), !survey.trim() && t("home.survey")].filter(Boolean);
      setError(`${t("home.fillIn")}: ${missing.join(", ")}`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ mode: "hierarchy", state, district, taluka, village, survey: survey.trim() });
      onFound(await api<LookupResponse>(`/api/lookup?${qs}`));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className={cn("grid gap-3 sm:grid-cols-2", !dock && "lg:grid-cols-5")}>
        <Field label={t("home.state")}>
          <NativeSelect value={state} onChange={(e) => setState(e.target.value)}>
            {packs.map((p) => (
              <option key={p.stateCode} value={p.stateCode}>
                {L(p.stateName)}
              </option>
            ))}
            {upcoming.map((u) => (
              <option key={u.stateCode} value={u.stateCode} disabled>
                {L(u.name)} — {t("home.comingSoon")}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("home.district")}>
          <NativeSelect value={district} onChange={(e) => { setDistrict(e.target.value); setTaluka(""); setVillage(""); setSurvey(""); }}>
            <option value="">{t("home.select")}</option>
            {tree.map((d) => <option key={d.name}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label={t("home.taluka")}>
          <NativeSelect value={taluka} disabled={!district} onChange={(e) => { setTaluka(e.target.value); setVillage(""); setSurvey(""); }}>
            <option value="">{t("home.select")}</option>
            {talukas.map((d) => <option key={d.name}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label={t("home.village")}>
          <NativeSelect value={village} disabled={!taluka} onChange={(e) => { setVillage(e.target.value); setSurvey(""); }}>
            <option value="">{t("home.select")}</option>
            {villages.map((d) => <option key={d.name}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label={pack ? L(pack.terminology.surveyNumberLabel) : t("home.survey")} className={dock ? "sm:col-span-2" : undefined}>
          <Input
            value={survey}
            disabled={!village}
            onChange={(e) => setSurvey(e.target.value)}
            list="survey-options"
            placeholder={surveys[0]?.name ?? "e.g. 245"}
            inputMode="text"
            autoComplete="off"
            className="num"
          />
          <datalist id="survey-options">
            {surveys.map((s) => <option key={s.name} value={s.name} />)}
          </datalist>
        </Field>
      </div>
      <div className={cn("flex flex-col gap-3", !dock && "sm:flex-row sm:items-center sm:justify-between")}>
        <p className="text-xs text-muted-foreground">
          Same as on the <Term id={state === "KA" ? "rtc" : "seven-twelve"} /> — include the Hissa (e.g. <span className="num">1123/2</span>).
        </p>
        <Button type="submit" size="lg" disabled={loading} aria-disabled={!canSubmit} className={dock ? "h-12 w-full bg-brand-800 text-base hover:bg-brand-700" : undefined}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />} {t("home.search")}
        </Button>
      </div>
      {error && <p className="rounded-md bg-flag-soft px-3 py-2 text-sm text-flag" role="alert">{error}</p>}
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
