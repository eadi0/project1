"use client";

import * as React from "react";
import { Info, MapPin, RotateCcw, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox, type ComboOption } from "./combobox";
import { locationSource } from "@/lib/locations/client";
import {
  LIVE_STATES,
  QUICK_HUBS,
  recordOfRights,
  subDistrictTerm,
  surveyTerm,
  type AreaEntry,
  type LocationMeta,
  type LocationSelection,
  type StateEntry,
  type VillageEntry,
} from "@/lib/locations";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type Load<T> = { status: "idle" | "loading" | "ready" | "error"; data: T; error?: string };
const idle = <T,>(data: T): Load<T> => ({ status: "idle", data });

/** Load a child list whenever its parent code changes; stale responses are ignored. */
function useLevel<T>(key: number | null, fetcher: (k: number) => Promise<T>, empty: T, retry: number): Load<T> {
  const [s, setS] = React.useState<Load<T>>(idle(empty));
  React.useEffect(() => {
    if (key == null) {
      setS(idle(empty));
      return;
    }
    let live = true;
    setS({ status: "loading", data: empty });
    fetcher(key).then(
      (data) => live && setS({ status: "ready", data }),
      (e: Error) => live && setS({ status: "error", data: empty, error: e.message }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);
  return s;
}

const fmt = (n: number) => n.toLocaleString("en-IN");
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export interface LocationSelectorProps {
  /** Fires on every change; `null` until State → District → (Sub-District) → Village are all set. */
  onChange: (selection: LocationSelection | null) => void;
  survey: string;
  onSurveyChange: (v: string) => void;
  /** Two-column layout for narrow docks; five columns on wide pages. */
  dense?: boolean;
  idPrefix?: string;
  /** Fires whenever the State / UT changes (before the rest of the cascade is complete). */
  onStateChange?: (stateCode: number | null) => void;
  /** Start pre-selected (e.g. handed over from the Land Map). Read on mount only. */
  initial?: { stateCode: number; districtCode?: number | null; subDistrictCode?: number | null; villageCode?: number | null };
  /** Phone layout: two columns at every width, and no hub chips (the screen shows its own). */
  compact?: boolean;
}

/**
 * Cascading pan-India location picker: State/UT → District → Sub-District → Village,
 * on official LGD codes. Each tier loads one small shard on demand; changing a
 * parent resets every tier below it.
 */
export function LocationSelector({ onChange, survey, onSurveyChange, dense, idPrefix = "loc", onStateChange, initial, compact }: LocationSelectorProps) {
  const { t } = useI18n();
  const src = locationSource();
  const [retry, setRetry] = React.useState(0);

  const [stateCode, setStateCode] = React.useState<number | null>(initial?.stateCode ?? null);
  const [districtCode, setDistrictCode] = React.useState<number | null>(initial?.districtCode ?? null);
  const [subCode, setSubCode] = React.useState<number | null>(initial?.subDistrictCode ?? null);
  const [villageCode, setVillageCode] = React.useState<number | null>(initial?.villageCode ?? null);
  const [freeVillage, setFreeVillage] = React.useState("");

  const [meta, setMeta] = React.useState<LocationMeta | null>(null);
  const states = useLevel<StateEntry[]>(0, () => src.states(), [], retry);
  const districts = useLevel<AreaEntry[]>(stateCode, (c) => src.districts(c), [], retry);
  const subs = useLevel<AreaEntry[]>(districtCode, (c) => src.subDistricts(c), [], retry);
  const villages = useLevel<VillageEntry[] | null>(subCode, (c) => src.villages(c), [], retry);

  const focusSub = React.useRef(false);
  React.useEffect(() => {
    if (focusSub.current && subs.status === "ready") {
      focusSub.current = false;
      requestAnimationFrame(() => document.getElementById(`${idPrefix}-${subs.data.length ? "sub" : "village"}`)?.focus());
    }
  }, [subs, idPrefix]);

  React.useEffect(() => {
    src.meta().then(setMeta);
  }, [src]);

  const state = states.data.find((s) => s.c === stateCode) ?? null;
  const district = districts.data.find((d) => d[0] === districtCode) ?? null;
  const sub = subs.data.find((d) => d[0] === subCode) ?? null;
  const village = villages.data?.find((v) => v[0] === villageCode) ?? null;

  /* ── cascade resets ── */
  const pickState = (c: number | null) => {
    setStateCode(c);
    setDistrictCode(null);
    setSubCode(null);
    setVillageCode(null);
    setFreeVillage("");
    onSurveyChange("");
  };
  const pickDistrict = (c: number | null) => {
    setDistrictCode(c);
    setSubCode(null);
    setVillageCode(null);
    setFreeVillage("");
    onSurveyChange("");
  };
  const pickSub = (c: number | null) => {
    setSubCode(c);
    setVillageCode(null);
    setFreeVillage("");
    onSurveyChange("");
  };
  const pickVillage = (c: number | null) => {
    setVillageCode(c);
    onSurveyChange("");
  };
  const pickHub = (h: (typeof QUICK_HUBS)[number]) => {
    setStateCode(h.stateCode);
    setDistrictCode(h.districtCode);
    setSubCode(null);
    setVillageCode(null);
    setFreeVillage("");
    onSurveyChange("");
    // Move the user straight on to the next tier once it has loaded.
    focusSub.current = true;
  };

  /* ── when the next tier has nothing to pick, fall back to free text ── */
  const noSubs = districts.status === "ready" && !!district && subs.status === "ready" && subs.data.length === 0;
  const villageListMissing = subs.status === "ready" && !!sub && villages.status === "ready" && villages.data === null;
  const noVillages = !!sub && villages.status === "ready" && villages.data !== null && villages.data.length === 0;
  const freeTextVillage = noSubs || noVillages || villageListMissing;

  /* ── emit ── */
  const selection = React.useMemo<LocationSelection | null>(() => {
    if (!state || !district) return null;
    if (!noSubs && !sub) return null;
    const vName = freeTextVillage ? freeVillage.trim() : village?.[1] ?? "";
    if (!vName) return null;
    return {
      stateCode: state.c,
      stateName: state.n,
      districtCode: district[0],
      districtName: district[1],
      subDistrictCode: sub?.[0] ?? null,
      subDistrictName: sub?.[1] ?? "",
      villageCode: freeTextVillage ? null : village?.[0] ?? null,
      villageName: vName,
      surveyNumber: survey.trim(),
    };
  }, [state, district, sub, village, noSubs, freeTextVillage, freeVillage, survey]);

  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  React.useEffect(() => onChangeRef.current(selection), [selection]);
  const onStateRef = React.useRef(onStateChange);
  onStateRef.current = onStateChange;
  React.useEffect(() => onStateRef.current?.(stateCode), [stateCode]);

  /* ── options ── */
  const stateOptions = React.useMemo<ComboOption[]>(() => {
    const opt = (s: StateEntry, group: string): ComboOption => ({
      value: s.c,
      label: s.n,
      sub: s.l && s.l !== s.n ? s.l : undefined,
      hint: fill(t("loc.count.districts"), { n: fmt(s.d) }),
      badge: LIVE_STATES.has(s.c) ? t("loc.live") : s.ut ? t("loc.ut") : undefined,
      group,
    });
    const live = states.data.filter((s) => LIVE_STATES.has(s.c)).map((s) => opt(s, t("loc.liveGroup")));
    return [...live, ...states.data.map((s) => opt(s, t("loc.allGroup")))];
  }, [states.data, t]);

  const districtOptions = React.useMemo<ComboOption[]>(
    () =>
      districts.data.map(([c, n, k]) => ({
        value: c,
        label: n,
        hint: k ? fill(t("loc.count.sub"), { n: fmt(k) }) : undefined,
        badge: QUICK_HUBS.some((h) => h.districtCode === c) ? t("loc.live") : undefined,
      })),
    [districts.data, t],
  );
  const subOptions = React.useMemo<ComboOption[]>(
    () => subs.data.map(([c, n, k]) => ({ value: c, label: n, hint: fill(t("loc.count.villages"), { n: fmt(k) }) })),
    [subs.data, t],
  );
  const villageOptions = React.useMemo<ComboOption[]>(() => (villages.data ?? []).map(([c, n]) => ({ value: c, label: n })), [villages.data]);

  const tier = state ? subDistrictTerm(state.c) : t("loc.subDistrict");
  const selectFirst = (parent: string) => fill(t("loc.selectFirst"), { parent });
  const common = {
    emptyText: t("loc.noMatch"),
    moreText: (n: number, total: number) => fill(t("loc.showing"), { n: fmt(n), total: fmt(total) }),
    clearLabel: t("loc.clear"),
  };
  const err = [states, districts, subs, villages].find((l) => l.status === "error");
  const notLive = state && !LIVE_STATES.has(state.c);
  const noteId = `${idPrefix}-note`;

  return (
    <div className="space-y-3">
      {/* Quick Select Hubs */}
      {!compact && (
      <div role="group" aria-label={t("loc.hubs")} className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Sparkles className="size-3.5 text-brand-500" aria-hidden /> {t("loc.hubs")}
        </span>
        {QUICK_HUBS.map((h) => {
          const on = districtCode === h.districtCode;
          return (
            <button
              key={h.key}
              type="button"
              aria-pressed={on}
              onClick={() => pickHub(h)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-brand-700 bg-brand-800 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50",
              )}
            >
              <MapPin className="size-3" aria-hidden /> {h.short}
            </button>
          );
        })}
      </div>
      )}

      <div className={cn("grid gap-3", compact ? "grid-cols-2 gap-x-2.5 [&>*]:min-w-0" : dense ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-5")}>
        <Tier id={`${idPrefix}-state`} label={t("loc.state")}>
          <Combobox
            id={`${idPrefix}-state`}
            label={t("loc.state")}
            options={stateOptions}
            value={stateCode}
            onChange={pickState}
            loading={states.status === "loading"}
            placeholder={t("loc.search")}
            {...common}
          />
        </Tier>
        <Tier id={`${idPrefix}-district`} label={t("loc.district")}>
          <Combobox
            id={`${idPrefix}-district`}
            label={t("loc.district")}
            options={districtOptions}
            value={districtCode}
            onChange={pickDistrict}
            disabled={!state}
            loading={districts.status === "loading"}
            placeholder={state ? t("loc.search") : selectFirst(t("loc.state"))}
            {...common}
          />
        </Tier>
        <Tier id={`${idPrefix}-sub`} label={tier}>
          <Combobox
            id={`${idPrefix}-sub`}
            label={tier}
            options={subOptions}
            value={subCode}
            onChange={pickSub}
            disabled={!district || noSubs}
            loading={subs.status === "loading"}
            placeholder={noSubs ? "—" : district ? t("loc.search") : selectFirst(t("loc.district"))}
            describedBy={noSubs ? noteId : undefined}
            {...common}
          />
        </Tier>
        <Tier id={`${idPrefix}-village`} label={freeTextVillage && !villageListMissing ? t("loc.locality") : t("loc.village")}>
          {freeTextVillage ? (
            <Input
              id={`${idPrefix}-village`}
              value={freeVillage}
              onChange={(e) => setFreeVillage(e.target.value)}
              placeholder={t("loc.search")}
              autoComplete="off"
              aria-describedby={noteId}
            />
          ) : (
            <Combobox
              id={`${idPrefix}-village`}
              label={t("loc.village")}
              options={villageOptions}
              value={villageCode}
              onChange={pickVillage}
              disabled={!sub}
              loading={villages.status === "loading"}
              placeholder={sub ? t("loc.search") : selectFirst(tier)}
              {...common}
            />
          )}
        </Tier>
        <Tier id={`${idPrefix}-survey`} label={state ? surveyTerm(state.c) : t("home.survey")} className={compact ? "col-span-2" : dense ? "sm:col-span-2" : undefined}>
          <Input
            id={`${idPrefix}-survey`}
            value={survey}
            onChange={(e) => onSurveyChange(e.target.value)}
            disabled={!selection}
            placeholder="e.g. 1123/2"
            autoComplete="off"
            spellCheck={false}
            className="num"
            aria-describedby={`${idPrefix}-survey-hint`}
          />
        </Tier>
      </div>

      <p id={`${idPrefix}-survey-hint`} className="text-xs text-muted-foreground">
        {fill(t("loc.surveyHint"), { ror: recordOfRights(state?.c) })}
      </p>

      {(noSubs || noVillages || villageListMissing) && (
        <p id={noteId} className="flex items-start gap-1.5 text-xs text-slate-600">
          <Info className="mt-0.5 size-3.5 shrink-0 text-brand-500" aria-hidden />
          {villageListMissing ? t("loc.notBundled") : noSubs ? t("loc.noSub") : t("loc.noVillages")}
        </p>
      )}
      {notLive && (
        <p role="status" className="flex items-start gap-1.5 rounded-md bg-action-soft px-3 py-2 text-xs text-action">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {fill(t("loc.notLive"), { state: state.n })}
        </p>
      )}
      {err && (
        <p role="alert" className="flex items-center justify-between gap-2 rounded-md bg-flag-soft px-3 py-2 text-xs text-flag">
          {err.error}
          <button type="button" onClick={() => setRetry((r) => r + 1)} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
            <RotateCcw className="size-3" aria-hidden /> {t("loc.retry")}
          </button>
        </p>
      )}
      {/* Space is reserved so the async meta load never shifts the form. */}
      <p className="min-h-[2.75em] text-[11px] leading-snug text-muted-foreground">
        {fill(t("loc.source"), { date: meta?.source.observedOn ?? "2026-12-08" })}
        {meta && (
          <>
            {" "}·{" "}
            <span className="num">
              {fmt(meta.counts.states)} / {fmt(meta.counts.districts)} / {fmt(meta.counts.subDistricts)} / {fmt(meta.counts.villages)}
            </span>{" "}
            · {meta.source.licence}
          </>
        )}
      </p>
    </div>
  );
}

function Tier({ id, label, children, className }: { id: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} className="block truncate text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
