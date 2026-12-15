"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crosshair, Landmark, Loader2, LocateFixed, MapPinned, Navigation, ScrollText, Search, X } from "lucide-react";
import { Combobox, type ComboOption } from "@/components/locations/combobox";
import { STATUS_STYLE } from "@/components/state-rules/ui";
import type { BoundaryFeature } from "@/lib/geo/boundaries";
import type { LngLat } from "@/lib/geo/projection";
import { locationSource } from "@/lib/locations/client";
import { subDistrictTerm, type AreaEntry, type VillageEntry } from "@/lib/locations";
import { setLookupPrefill } from "@/lib/locations/prefill";
import { useSelectedParcel } from "@/lib/parcel/context";
import { useStateRules, terminologyFor } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { lengthParts } from "./format";

export interface JurisdictionState {
  ll: LngLat;
  status: "loading" | "ready";
  state: BoundaryFeature | null;
  district: BoundaryFeature | null;
  /** Pre-selected LGD codes (e.g. a village picked in search). */
  subDistrictCode?: number | null;
  villageCode?: number | null;
  /** True when the point is a district/village centroid rather than a clicked spot. */
  approximate?: boolean;
}

const fmt = (n: number) => n.toLocaleString("en-IN");

/** "Check State Rules" + "Run Plot Lookup", pre-filled with the jurisdiction. */
export function JurisdictionActions({
  stateCode,
  districtCode,
  subDistrictCode = null,
  villageCode = null,
  names,
  className,
}: {
  stateCode: number;
  districtCode: number | null;
  subDistrictCode?: number | null;
  villageCode?: number | null;
  /** Place names, so the hand-off can also set the app-wide active plot. */
  names?: { state: string; district?: string | null; subDistrict?: string | null; village?: string | null };
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { setParcel } = useSelectedParcel();
  const activate = () => {
    if (!names) return;
    setParcel({
      stateCode,
      stateName: names.state,
      districtCode,
      districtName: names.district ?? undefined,
      subDistrictCode,
      subDistrictName: names.subDistrict ?? undefined,
      villageCode,
      villageName: names.village ?? undefined,
      source: "map",
    });
  };
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      <Link
        href={`/state-rules?state=${stateCode}`}
        onClick={activate}
        className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-semibold leading-tight text-brand-800 transition hover:border-brand-300"
      >
        <Landmark className="size-4 shrink-0" /> {t("map.jur.checkRules")}
      </Link>
      <button
        type="button"
        onClick={() => {
          activate();
          setLookupPrefill({ stateCode, districtCode, subDistrictCode, villageCode });
          router.push("/");
        }}
        className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-800 px-2 py-1.5 text-center text-xs font-semibold leading-tight text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99]"
      >
        <Search className="size-4 shrink-0" /> {t("map.jur.lookup")}
      </button>
    </div>
  );
}

function useList<T>(key: number | null, load: (k: number) => Promise<T>, empty: T) {
  const [s, setS] = React.useState<{ key: number | null; data: T; loading: boolean }>({ key: null, data: empty, loading: false });
  React.useEffect(() => {
    if (key == null) {
      setS({ key: null, data: empty, loading: false });
      return;
    }
    let live = true;
    setS({ key, data: empty, loading: true });
    load(key).then(
      (data) => live && setS({ key, data, loading: false }),
      () => live && setS({ key, data: empty, loading: false }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return s;
}

/**
 * Pin-drop / click result anywhere in India: State → District from the
 * boundary layers (point-in-polygon), then Sub-District and Village picked
 * from the official LGD lists, with the State's own land-record system.
 */
export function JurisdictionCard({
  jur,
  parcel,
  onZoomDistrict,
  onFlyParcel,
  onClose,
}: {
  jur: JurisdictionState | null;
  parcel: { hit: { id: string; label: string } | null; nearest: { id: string; label: string; m: number } | null } | null;
  onZoomDistrict: (f: BoundaryFeature) => void;
  onFlyParcel: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const src = locationSource();
  const stateCode = jur?.state?.s ?? null;
  const { rules } = useStateRules(stateCode);
  const terms = React.useMemo(() => terminologyFor(rules), [rules]);

  // District: the polygon's LGD code, or a pick from the LGD list when the polygon is unmatched (e.g. Delhi).
  const districts = useList<AreaEntry[]>(stateCode, (c) => src.districts(c), []);
  const [districtPick, setDistrictPick] = React.useState<number | null>(null);
  const districtCode = jur?.district?.c ?? districtPick;
  const [sub, setSub] = React.useState<number | null>(jur?.subDistrictCode ?? null);
  const [village, setVillage] = React.useState<number | null>(jur?.villageCode ?? null);
  const subs = useList<AreaEntry[]>(districtCode, (c) => src.subDistricts(c), []);
  const villages = useList<VillageEntry[] | null>(sub, (c) => src.villages(c), []);

  // Reset the lower tiers whenever the pin lands in a new place.
  const placeKey = `${jur?.state?.s}|${jur?.district?.c}|${jur?.district?.n}|${jur?.subDistrictCode}|${jur?.villageCode}`;
  React.useEffect(() => {
    setDistrictPick(null);
    setSub(jur?.subDistrictCode ?? null);
    setVillage(jur?.villageCode ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey]);

  const common = {
    emptyText: t("loc.noMatch"),
    moreText: (n: number, total: number) => t("loc.showing").replace("{n}", fmt(n)).replace("{total}", fmt(total)),
    clearLabel: t("loc.clear"),
  };
  const subTerm = terms.isLocal ? terms.subDivisionUnit.en : subDistrictTerm(stateCode);
  const subOptions = React.useMemo<ComboOption[]>(() => subs.data.map(([c, n, k]) => ({ value: c, label: n, hint: k ? t("loc.count.villages").replace("{n}", fmt(k)) : undefined })), [subs.data, t]);
  const villageOptions = React.useMemo<ComboOption[]>(() => (villages.data ?? []).map(([c, n]) => ({ value: c, label: n })), [villages.data]);
  const districtOptions = React.useMemo<ComboOption[]>(() => districts.data.map(([c, n]) => ({ value: c, label: n })), [districts.data]);
  const districtName = jur?.district?.c != null ? jur.district.n : districts.data.find((d) => d[0] === districtPick)?.[1] ?? jur?.district?.n ?? null;

  return (
    <div className="rounded-xl border border-white/60 bg-white/95 text-sm shadow-glass backdrop-blur-md" role="region" aria-label={t("map.jur.title")} aria-live="polite">
      <div className="flex items-start gap-2 px-3 pt-3">
        <Crosshair className="mt-0.5 size-4 shrink-0 text-brand-500" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-[10px]">{t("map.jur.title")}</p>
          {!jur ? (
            <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{t("map.pinHint")}</p>
          ) : (
            <p className="num mt-0.5 text-xs text-slate-500">
              {jur.ll[1].toFixed(5)}°N, {jur.ll[0].toFixed(5)}°E{jur.approximate && <span className="ml-1 text-slate-400">· {t("map.jur.approx")}</span>}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t("map.close")}>
          <X className="size-4" />
        </button>
      </div>

      {jur && jur.status === "loading" && (
        <p className="flex items-center gap-2 px-3 pb-3 pt-2 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> {t("map.jur.loading")}
        </p>
      )}

      {jur && jur.status === "ready" && !jur.state && <p className="px-3 pb-3 pt-2 text-[13px] text-slate-600">{t("map.jur.outside")}</p>}

      {jur && jur.status === "ready" && jur.state && (
        <div className="max-h-[30vh] overflow-y-auto px-3 pb-3 sm:max-h-[min(60vh,34rem)]">
          <dl className="mt-2 grid grid-cols-[7.5rem_1fr] items-baseline gap-x-2 gap-y-1.5 text-[13px]">
            <dt className="text-xs text-slate-500">{t("map.jur.state")}</dt>
            <dd className="font-semibold text-slate-800">
              {jur.state.n}
              {jur.state.ut && <span className="ml-1.5 rounded bg-slate-100 px-1 py-px text-[10px] font-semibold text-slate-500">UT</span>}
            </dd>
            <dt className="text-xs text-slate-500">{t("map.jur.district")}</dt>
            <dd className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-800">
              <span className="truncate">{districtName ?? "—"}</span>
              {jur.district && (
                <button type="button" onClick={() => onZoomDistrict(jur.district!)} className="shrink-0 rounded p-0.5 text-brand-600 hover:bg-brand-50" title={t("map.jur.zoomDistrict")} aria-label={t("map.jur.zoomDistrict")}>
                  <LocateFixed className="size-3.5" />
                </button>
              )}
            </dd>
            <dt className="text-xs text-slate-500">{t("map.jur.record")}</dt>
            <dd className="font-semibold text-brand-800">
              {terms.recordOfRights.en}
              {terms.recordOfRights.local && <span className="ml-1 font-normal text-slate-500">· {terms.recordOfRights.local}</span>}
            </dd>
            <dt className="text-xs text-slate-500">{t("map.jur.map")}</dt>
            <dd className="text-slate-700">{terms.cadastralMap.en}</dd>
          </dl>

          {rules && (
            <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLE[rules.agriculturistRestriction.status])}>
              <ScrollText className="size-3" /> {t(`sr.status.${rules.agriculturistRestriction.status}` as DictKey)}
            </p>
          )}

          <div className="mt-3 space-y-2">
            {jur.district?.c == null && (
              <Field label={t("map.jur.district")}>
                <Combobox
                  id="jur-district"
                  label={t("map.jur.district")}
                  options={districtOptions}
                  value={districtPick}
                  onChange={(v) => {
                    setDistrictPick(v);
                    setSub(null);
                    setVillage(null);
                  }}
                  loading={districts.loading}
                  placeholder={t("map.jur.pickDistrict")}
                  {...common}
                />
              </Field>
            )}
            <Field label={subTerm}>
              <Combobox
                id="jur-sub"
                label={subTerm}
                options={subOptions}
                value={sub}
                onChange={(v) => {
                  setSub(v);
                  setVillage(null);
                }}
                disabled={districtCode == null}
                loading={subs.loading}
                placeholder={`${t("map.jur.pick")} ${subTerm}`}
                {...common}
              />
            </Field>
            <Field label={t("map.jur.village")}>
              {villages.data === null ? (
                <p className="rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-500">{t("map.jur.noVillageList")}</p>
              ) : (
                <Combobox
                  id="jur-village"
                  label={t("map.jur.village")}
                  options={villageOptions}
                  value={village}
                  onChange={setVillage}
                  disabled={sub == null}
                  loading={villages.loading}
                  placeholder={sub == null ? "—" : `${t("map.jur.pick")} ${t("map.jur.village")}`}
                  {...common}
                />
              )}
            </Field>
          </div>

          {parcel?.hit ? (
            <button type="button" onClick={() => onFlyParcel(parcel.hit!.id)} className="mt-3 flex w-full items-center gap-1.5 rounded-lg bg-brand-50 px-2 py-1.5 text-left text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100 hover:bg-brand-100">
              <MapPinned className="size-3.5 shrink-0" /> <span className="truncate">{parcel.hit.label}</span>
            </button>
          ) : parcel?.nearest ? (
            <button type="button" onClick={() => onFlyParcel(parcel.nearest!.id)} className="mt-3 flex w-full items-center gap-1.5 rounded-lg bg-brand-50 px-2 py-1.5 text-left text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100 hover:bg-brand-100">
              <Navigation className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("map.pin.nearest")}: {parcel.nearest.label} · <span className="num">{lengthParts(parcel.nearest.m).primary}</span>
              </span>
            </button>
          ) : null}

          <p className="mt-2 text-[10.5px] leading-snug text-slate-400">{t("map.jur.indicative")}</p>
        </div>
      )}
      {jur && jur.status === "ready" && jur.state && (
        <div className="border-t border-slate-200/70 px-3 py-2.5">
          <JurisdictionActions
            stateCode={jur.state.s}
            districtCode={districtCode}
            subDistrictCode={sub}
            villageCode={village}
            names={{
              state: jur.state.n,
              district: districtName,
              subDistrict: subs.data.find((x) => x[0] === sub)?.[1] ?? null,
              village: (villages.data ?? []).find((x) => x[0] === village)?.[1] ?? null,
            }}
          />
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-center gap-x-2">
      <span className="text-xs text-slate-500">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
