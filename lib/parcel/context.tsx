"use client";

import * as React from "react";
import type { LandRecord } from "@/lib/types/domain";
import { RULE_PACK_STATE } from "@/lib/locations";

/**
 * The buyer's active plot, shared by every tab (State Rules, Quick Check,
 * Landed Cost, Deal Tracker…). Set by a Plot Lookup, the LGD cascade, a map
 * pick or an opened report; persisted in localStorage so it survives reloads
 * and works the same in the hosted app and the static build.
 */
export type ParcelSource = "lookup" | "selector" | "map" | "report" | "upload";

export interface ActiveParcel {
  /** Official LGD state code. */
  stateCode: number;
  stateName: string;
  districtCode?: number | null;
  districtName?: string;
  subDistrictCode?: number | null;
  subDistrictName?: string;
  villageCode?: number | null;
  villageName?: string;
  surveyNumber?: string;
  ulpin?: string;
  /** Sample land-record id when the plot resolves to a record we can report on. */
  recordId?: string;
  source: ParcelSource;
  updatedAt: number;
}

export type ActiveParcelInput = Omit<ActiveParcel, "updatedAt">;

const KEY = "zc.activeParcel";
const RECENT_KEY = "zc.recentParcels";
const EVENT = "zc:active-parcel";

function read(): ActiveParcel | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as ActiveParcel;
    return p && typeof p.stateCode === "number" && typeof p.stateName === "string" ? p : null;
  } catch {
    return null;
  }
}

function write(p: ActiveParcel | null) {
  try {
    if (p) window.localStorage.setItem(KEY, JSON.stringify(p));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: context still lives in memory for this tab */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: p }));
}

function readRecent(): ActiveParcel[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as ActiveParcel[];
    return Array.isArray(list) ? list.filter((p) => p && typeof p.stateCode === "number").slice(0, 5) : [];
  } catch {
    return [];
  }
}

function pushRecent(p: ActiveParcel) {
  const list = [p, ...readRecent().filter((q) => !sameParcel(q, p))].slice(0, 5);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return list;
}

interface ParcelContextValue {
  parcel: ActiveParcel | null;
  /** Up to five recently active plots, newest first (includes the current one). */
  recent: ActiveParcel[];
  /** True once localStorage has been read (avoid acting on "no plot" before then). */
  ready: boolean;
  setParcel: (p: ActiveParcelInput) => void;
  clearParcel: () => void;
}

const ParcelContext = React.createContext<ParcelContextValue | null>(null);

export function SelectedParcelProvider({ children }: { children: React.ReactNode }) {
  const [parcel, setState] = React.useState<ActiveParcel | null>(null);
  const [ready, setReady] = React.useState(false);
  const [recent, setRecent] = React.useState<ActiveParcel[]>([]);

  React.useEffect(() => {
    setState(read());
    setRecent(readRecent());
    setReady(true);
    const onLocal = (e: Event) => {
      setState((e as CustomEvent<ActiveParcel | null>).detail ?? null);
      setRecent(readRecent());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setState(read());
      if (e.key === RECENT_KEY) setRecent(readRecent());
    };
    window.addEventListener(EVENT, onLocal);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onLocal);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setParcel = React.useCallback((p: ActiveParcelInput) => {
    const prev = read();
    // Ignore no-op writes so effects that set the plot on mount don't loop.
    if (prev && sameParcel(prev, p)) return;
    const next = { ...p, updatedAt: Date.now() };
    pushRecent(next);
    write(next);
  }, []);
  const clearParcel = React.useCallback(() => write(null), []);

  const value = React.useMemo(() => ({ parcel, recent, ready, setParcel, clearParcel }), [parcel, recent, ready, setParcel, clearParcel]);
  return <ParcelContext.Provider value={value}>{children}</ParcelContext.Provider>;
}

export function useSelectedParcel(): ParcelContextValue {
  const ctx = React.useContext(ParcelContext);
  if (!ctx) throw new Error("useSelectedParcel must be used inside <SelectedParcelProvider>");
  return ctx;
}

export function sameParcel(a: ActiveParcelInput, b: ActiveParcelInput) {
  return (
    a.stateCode === b.stateCode &&
    (a.districtCode ?? null) === (b.districtCode ?? null) &&
    (a.subDistrictCode ?? null) === (b.subDistrictCode ?? null) &&
    (a.villageCode ?? null) === (b.villageCode ?? null) &&
    (a.surveyNumber ?? "") === (b.surveyNumber ?? "") &&
    (a.recordId ?? "") === (b.recordId ?? "") &&
    (a.ulpin ?? "") === (b.ulpin ?? "")
  );
}

/* ───────────── helpers ───────────── */

const STATE_NAME_BY_PACK: Record<string, { code: number; name: string }> = {
  MH: { code: 27, name: "Maharashtra" },
  KA: { code: 29, name: "Karnataka" },
};

/** Active-plot payload for a sample land record (the record's own LGD codes win). */
export function parcelFromRecord(record: LandRecord, source: ParcelSource = "report"): ActiveParcelInput {
  const st = STATE_NAME_BY_PACK[record.stateCode] ?? { code: record.lgd?.stateCode ?? 0, name: record.stateCode };
  return {
    stateCode: record.lgd?.stateCode ?? st.code,
    stateName: st.name,
    districtCode: record.lgd?.districtCode ?? null,
    districtName: record.district,
    subDistrictCode: record.lgd?.subDistrictCode ?? null,
    subDistrictName: record.taluka,
    villageCode: record.lgd?.villageCode ?? null,
    villageName: record.village,
    surveyNumber: record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo,
    ulpin: record.ulpin,
    recordId: record.id,
    source,
  };
}

/** Two-letter rule-pack code ("MH" / "KA") when a full rule pack covers the plot's state. */
export function packCodeOf(p: Pick<ActiveParcel, "stateCode"> | null | undefined): string | null {
  return p ? RULE_PACK_STATE[p.stateCode] ?? null : null;
}

/** "Wagholi, Haveli, Pune, Maharashtra" — most specific first, skipping blanks. */
export function parcelPlace(p: ActiveParcel, depth: "short" | "full" = "full"): string {
  const parts = [p.villageName, p.subDistrictName, p.districtName, p.stateName].filter(Boolean) as string[];
  return depth === "short" ? parts.slice(0, 2).join(", ") || p.stateName : parts.join(", ");
}
