"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock, Loader2, Lock, LockOpen, Undo2, X } from "lucide-react";
import { MobileScreen } from "./mobile-shell";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { buyerMilestones, type MilestoneStatus } from "@/lib/deal/milestones";
import { escrowStatus } from "@/lib/deal/escrow";
import { useSelectedParcel, parcelFromRecord } from "@/lib/parcel/context";
import { useStateTerminology } from "@/lib/state-rules/client";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Order } from "@/lib/types/domain";
import { cn, formatINRCompact } from "@/lib/utils";

const PACK_LGD: Record<string, number> = { MH: 27, KA: 29 };
const ARM_KEY = "zc.watchdogArmed";

const ST: Record<MilestoneStatus, { label: DictKey; dot: string; chip: string; card: string; line: string; Icon: React.ComponentType<{ className?: string }> }> = {
  DONE: { label: "m.st.DONE", dot: "bg-[#0F5132] text-white", chip: "bg-emerald-100 text-[#0F5132]", card: "border border-slate-200 bg-white", line: "bg-[#0F5132]", Icon: Check },
  ACTIVE: { label: "m.st.ACTIVE", dot: "bg-[#D97706] text-white ring-[5px] ring-amber-200", chip: "bg-amber-100 text-amber-800", card: "border-[1.5px] border-amber-300 bg-amber-50", line: "bg-slate-300", Icon: Clock },
  PENDING: { label: "m.st.PENDING", dot: "bg-slate-200 text-slate-500", chip: "bg-slate-100 text-slate-600", card: "border border-dashed border-slate-300 bg-[#F8FAFC]", line: "bg-slate-300", Icon: Lock },
  BLOCKED: { label: "m.st.BLOCKED", dot: "bg-[#DC2626] text-white ring-[5px] ring-red-200", chip: "bg-red-100 text-red-700", card: "border-[1.5px] border-red-300 bg-red-50", line: "bg-slate-300", Icon: X },
};

function readArmed(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(ARM_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function MobileTracker() {
  const { t, L } = useI18n();
  const { parcel, ready, setParcel } = useSelectedParcel();
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [selId, setSelId] = React.useState<string | null>(null);
  const [lookup, setLookup] = React.useState<LookupResponse | null>(null);
  const [armed, setArmed] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [watchError, setWatchError] = React.useState<string | null>(null);

  React.useEffect(() => setArmed(readArmed()), []);
  React.useEffect(() => {
    api<{ orders: Order[] }>("/api/orders")
      .then((r) => setOrders(r.orders))
      .catch((e: Error) => setError(e.message));
  }, []);
  // The order for the buyer's active plot, else the newest.
  React.useEffect(() => {
    if (!orders || !ready || selId) return;
    setSelId((orders.find((o) => o.recordId === parcel?.recordId) ?? orders[0])?.id ?? null);
  }, [orders, ready, parcel, selId]);

  const order = orders?.find((o) => o.id === selId) ?? null;
  React.useEffect(() => {
    if (!order) return;
    let live = true;
    setLookup(null);
    api<LookupResponse>(`/api/lookup?id=${encodeURIComponent(order.recordId)}`)
      .then((r) => live && setLookup(r))
      .catch(() => live && setLookup(null));
    return () => {
      live = false;
    };
  }, [order?.recordId, order]);

  const terms = useStateTerminology(order ? PACK_LGD[order.stateCode] ?? null : null);
  const fill = (s: string) => s.replace(/\{ror\}/g, terms.recordOfRights.short).replace(/\{mut\}/g, terms.mutationRecord.short);
  const ms = React.useMemo(() => (order ? buyerMilestones(order, lookup ? { familyTree: lookup.intel.familyTree, hazards: lookup.intel.hazards } : null) : []), [order, lookup]);
  const esc = order ? escrowStatus(order) : null;
  const current = ms.findIndex((m) => m.status !== "DONE");
  const record = lookup?.record;
  const owners = record?.owners ?? [];
  const survey = record ? (record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo) : "…";

  const registered = Boolean(order?.registration);
  const watchOn = order ? (registered ? Boolean(order.watchdog?.enabled) : armed.includes(order.id)) : false;
  const toggleWatch = async () => {
    if (!order) return;
    setWatchError(null);
    if (!registered) {
      // Before registration the Watchdog cannot run yet: remember the buyer's choice and switch it on at registration.
      const next = watchOn ? armed.filter((x) => x !== order.id) : [...armed, order.id];
      setArmed(next);
      try {
        window.localStorage.setItem(ARM_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: choice lives for this visit */
      }
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body: { action: "SET_WATCHDOG", enabled: !watchOn } });
      setOrders((list) => list?.map((o) => (o.id === r.order.id ? r.order : o)) ?? list);
    } catch (e) {
      setWatchError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const escTitle: DictKey = !esc || esc.state === "NONE" ? "m.esc.NONE" : esc.state === "RELEASED" ? "m.esc.RELEASED" : esc.state === "REFUND_ELIGIBLE" ? "m.esc.REFUND" : "m.esc.LOCKED";
  const EscIcon = esc?.state === "RELEASED" ? LockOpen : esc?.state === "REFUND_ELIGIBLE" ? Undo2 : Lock;

  return (
    <MobileScreen>
      <header className="flex items-center gap-2.5 px-5 pb-1.5 pt-4">
        <h1 className="flex-1 font-display text-[22px] font-extrabold tracking-tight">{t("m.tr.title")}</h1>
        {ms.length > 0 && (
          <span className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-full px-3 text-xs font-bold", current === -1 ? "bg-emerald-100 text-[#0F5132]" : "bg-amber-100 text-amber-800")}>
            <span className={cn("size-[7px] rounded-full", current === -1 ? "bg-[#0F5132]" : "bg-[#D97706]")} aria-hidden />
            {current === -1 ? t("m.tr.allClear") : t("m.tr.gate").replace("{n}", String(current + 1)).replace("{total}", String(ms.length))}
          </span>
        )}
      </header>

      {error && (
        <p role="alert" className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {!orders && !error && (
        <p role="status" className="mx-5 mt-6 flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="size-4 animate-spin" /> {t("m.loading")}
        </p>
      )}
      {orders && orders.length === 0 && (
        <div className="mx-4 mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <p className="font-semibold">{t("m.tr.none")}</p>
          <Link href="/deal-tracker" className="mt-3 inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#0F5132] px-4 text-sm font-bold text-white">
            {t("m.tr.start")} <ArrowRight className="size-4" />
          </Link>
        </div>
      )}

      {order && (
        <>
          <section aria-labelledby="m-plot" className="mx-4 mt-2.5 rounded-[20px] bg-[#0F5132] p-4 text-white shadow-[0_14px_30px_-16px_rgba(15,81,50,0.6)]">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-200">{t("m.tr.active")}</p>
                <h2 id="m-plot" className="mt-0.5 font-display text-[19px] font-extrabold leading-tight">
                  {record ? `${record.village}, ${record.taluka}, ${record.district}` : order.plotLabel}
                </h2>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[11px] font-semibold text-emerald-200">{t("m.tr.token")}</p>
                <p className="num mt-0.5 font-display text-[22px] font-extrabold">{esc && esc.tokenAmount > 0 ? formatINRCompact(esc.tokenAmount) : "—"}</p>
              </div>
            </div>
            <dl className="mt-3.5 grid grid-cols-2 gap-2">
              <div className="min-w-0 rounded-xl bg-white/10 px-3 py-2">
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-emerald-200">{terms.parcelNumber.short}</dt>
                <dd className="num mt-0.5 truncate text-sm font-semibold">{survey}</dd>
              </div>
              <div className="min-w-0 rounded-xl bg-white/10 px-3 py-2">
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-emerald-200">{t("m.tr.seller").replace("{ror}", terms.recordOfRights.short)}</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold">
                  {owners.length ? owners[0].name : "…"}
                  {owners.length > 1 && ` + ${owners.length - 1}`}
                </dd>
              </div>
            </dl>
            {orders && orders.length > 1 && (
              <label className="mt-3 flex items-center gap-2 text-xs text-emerald-100">
                {t("m.tr.pick")}
                <select
                  value={order.id}
                  onChange={(e) => {
                    setSelId(e.target.value);
                    const o = orders.find((x) => x.id === e.target.value);
                    if (o && lookup?.record.id !== o.recordId) setLookup(null);
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-2 py-1.5 text-xs font-semibold text-white [&>option]:text-[#0F172A]"
                >
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.plotLabel}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>

          <h3 className="mx-5 mb-1 mt-5 text-xs font-bold uppercase tracking-[0.06em] text-slate-600">{t("m.tr.gates")}</h3>
          <ol className="px-4 pt-1.5">
            {ms.map((m, i) => {
              const s = ST[m.status];
              const doneChecks = m.checks.filter((c) => c.ok === true).length;
              const next = m.checks.find((c) => c.ok !== true);
              return (
                <li key={m.key} className="flex gap-3">
                  <div className="flex w-[34px] shrink-0 flex-col items-center">
                    <span className={cn("flex size-[34px] items-center justify-center rounded-full", s.dot)} aria-hidden>
                      <s.Icon className="size-4" />
                    </span>
                    {i < ms.length - 1 && <span className={cn("my-1 min-h-[18px] w-0.5 flex-1", s.line)} aria-hidden />}
                  </div>
                  <div className={cn("mb-2.5 min-w-0 flex-1 rounded-2xl px-3.5 py-3", s.card)}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">{t("m.tr.gateN").replace("{n}", String(i + 1))}</p>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold", s.chip)}>{t(s.label)}</span>
                    </div>
                    <p className="mt-1 text-[14.5px] font-bold leading-snug">{fill(L(m.title))}</p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-slate-600">
                      {m.status === "DONE" ? t("m.tr.cleared") : next ? fill(L(next.detail ?? next.label)) : ""}
                    </p>
                    {(m.status === "ACTIVE" || m.status === "BLOCKED") && (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-200" aria-hidden>
                          <span className={cn("block h-full", m.status === "BLOCKED" ? "bg-[#DC2626]" : "bg-[#D97706]")} style={{ width: `${(doneChecks / m.checks.length) * 100}%` }} />
                        </span>
                        <span className="text-[11.5px] font-bold text-amber-800">{t("m.tr.checks").replace("{n}", String(doneChecks)).replace("{total}", String(m.checks.length))}</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <Link
            href={`/deal-tracker?record=${encodeURIComponent(order.recordId)}`}
            onClick={() => record && setParcel(parcelFromRecord(record, "report"))}
            className="mx-5 inline-flex items-center gap-1 text-[13px] font-semibold text-[#0F5132] hover:underline"
          >
            {t("m.tr.full")} <ArrowRight className="size-3.5" />
          </Link>
          <div className="h-48" aria-hidden />

          <section
            aria-label={t("m.tr.protection")}
            className="fixed inset-x-0 bottom-[calc(max(16px,env(safe-area-inset-bottom))+78px)] z-20 mx-auto w-[calc(100%-32px)] max-w-[448px] rounded-[20px] border border-slate-200 bg-white p-3.5 shadow-[0_18px_36px_-16px_rgba(15,23,42,0.4)]"
          >
            <div className="flex items-center gap-3">
              <span className={cn("flex size-[42px] shrink-0 items-center justify-center rounded-xl", esc?.state === "REFUND_ELIGIBLE" ? "bg-red-100 text-red-700" : "bg-emerald-100 text-[#0F5132]")}>
                <EscIcon className="size-[22px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-bold">{t(escTitle)}</p>
                <p className="text-[12.5px] leading-snug text-slate-600">
                  {esc && esc.tokenAmount > 0
                    ? t(esc.state === "RELEASED" ? "m.esc.subReleased" : esc.state === "REFUND_ELIGIBLE" ? "m.esc.subRefund" : "m.esc.sub")
                        .replace("{amt}", formatINRCompact(esc.tokenAmount))
                        .replace("{n}", String(esc.unlockedCount))
                        .replace("{total}", String(esc.gates.length))
                    : t("m.esc.subNone")}
                </p>
              </div>
            </div>
            <div className="my-3 h-px bg-slate-200" />
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p id="m-watch" className="text-sm font-semibold">
                  {t("m.tr.watch")}
                </p>
                <p id="m-watch-note" className="text-xs leading-snug text-slate-600">
                  {watchOn ? (registered ? t("m.tr.watchOn").replace("{plot}", survey) : t("m.tr.watchArmed")) : t("m.tr.watchOff")}
                </p>
                {watchError && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {watchError}
                  </p>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={watchOn}
                aria-labelledby="m-watch"
                aria-describedby="m-watch-note"
                disabled={busy}
                onClick={toggleWatch}
                className={cn(
                  "relative h-8 w-[52px] shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/50 focus-visible:ring-offset-2 disabled:opacity-60",
                  watchOn ? "bg-[#0F5132]" : "bg-slate-300",
                )}
              >
                <span className={cn("absolute top-[3px] size-[26px] rounded-full bg-white shadow transition-[left]", watchOn ? "left-[23px]" : "left-[3px]")} />
              </button>
            </div>
          </section>
        </>
      )}
    </MobileScreen>
  );
}
