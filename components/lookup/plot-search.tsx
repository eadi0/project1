"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Landmark, Loader2, Map as MapIcon, Search } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Term } from "@/components/glossary/term";
import { MapPinPicker } from "./map-pin-picker";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import type { GeoNode } from "@/lib/data/land-records";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import { useI18n } from "@/lib/i18n/context";
import { isValidUlpin, normaliseUlpin } from "@/lib/units";
import { cn } from "@/lib/utils";

export function PlotSearch({ packs, upcoming }: { packs: RulePackSummary[]; upcoming: UpcomingState[] }) {
  const { t, L } = useI18n();
  const router = useRouter();
  const go = React.useCallback((r: LookupResponse) => router.push(`/report/quick?id=${encodeURIComponent(r.record.id)}`), [router]);

  return (
    <Tabs defaultValue="hierarchy" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="hierarchy">
          <Landmark /> <span className="hidden sm:inline">{t("home.mode.hierarchy")}</span>
          <span className="sm:hidden">Gat No.</span>
        </TabsTrigger>
        <TabsTrigger value="ulpin">
          <Fingerprint /> <span className="hidden sm:inline">{t("home.mode.ulpin")}</span>
          <span className="sm:hidden">ULPIN</span>
        </TabsTrigger>
        <TabsTrigger value="map">
          <MapIcon /> <span className="hidden sm:inline">{t("home.mode.map")}</span>
          <span className="sm:hidden">Map</span>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="hierarchy">
        <HierarchySearch packs={packs} upcoming={upcoming} onFound={go} />
      </TabsContent>
      <TabsContent value="ulpin">
        <UlpinSearch onFound={go} />
      </TabsContent>
      <TabsContent value="map">
        <MapPinPicker onResult={go} />
      </TabsContent>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Records are pulled from {packs.map((p) => p.terminology.landRecordsPortal.split(" (")[0]).join(" & ")} — {L(packs[0]?.terminology.recordOfRights)} /{" "}
        {L(packs[1]?.terminology.recordOfRights)}.
      </p>
    </Tabs>
  );
}

function HierarchySearch({ packs, upcoming, onFound }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; onFound: (r: LookupResponse) => void }) {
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
    if (!canSubmit) return;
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
        <Field label={pack ? L(pack.terminology.surveyNumberLabel) : t("home.survey")}>
          <Input
            value={survey}
            disabled={!village}
            onChange={(e) => setSurvey(e.target.value)}
            list="survey-options"
            placeholder={surveys[0]?.name ?? "e.g. 245"}
            inputMode="text"
            autoComplete="off"
          />
          <datalist id="survey-options">
            {surveys.map((s) => <option key={s.name} value={s.name} />)}
          </datalist>
        </Field>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Same as on the <Term id={state === "KA" ? "rtc" : "seven-twelve"} /> — include the Hissa (e.g. <span className="font-mono">1123/2</span>).
        </p>
        <Button type="submit" size="lg" disabled={!canSubmit || loading}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />} {t("home.search")}
        </Button>
      </div>
      {error && <p className="rounded-md bg-flag-soft px-3 py-2 text-sm text-flag" role="alert">{error}</p>}
    </form>
  );
}

function UlpinSearch({ onFound }: { onFound: (r: LookupResponse) => void }) {
  const { t } = useI18n();
  const [value, setValue] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const norm = normaliseUlpin(value);
  const valid = isValidUlpin(value);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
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
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Input
            id="ulpin"
            value={value}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
            maxLength={20}
            placeholder="MH25PN0WGH1123"
            className="h-12 font-mono text-lg tracking-[0.2em]"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="ulpin-help"
          />
          <span className={cn("absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium num", valid ? "text-clear" : "text-muted-foreground")}>
            {norm.length}/14
          </span>
        </div>
        <Button type="submit" size="lg" className="h-12" disabled={!valid || loading}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />} {t("home.search")}
        </Button>
      </div>
      <p id="ulpin-help" className="text-xs text-muted-foreground">
        {t("home.ulpinHelp")} Try{" "}
        {["MH25PN1HJW0245", "KA20BU1CDP0453"].map((u, i) => (
          <React.Fragment key={u}>
            {i > 0 && " or "}
            <button type="button" className="font-mono text-brand-600 underline underline-offset-2" onClick={() => setValue(u)}>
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
