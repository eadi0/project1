"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Gavel,
  GitFork,
  History,
  Landmark,
  Loader2,
  Lock,
  Plus,
  Ruler,
  ShieldCheck,
  ShieldOff,
  Timer,
  Trash2,
  Unlock,
  Globe2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { DealTimeline } from "./deal-timeline";
import { OrderForm, type PlotOption } from "./order-form";
import { SampleReportModal } from "./sample-report-modal";
import { CertificateView } from "./certificate-view";
import { DocumentUpload } from "@/components/consent/document-upload";
import { TrustStrip } from "@/components/layout/trust-strip";
import { RiskChip } from "@/components/intel/risk-chip";
import { FamilyTreeGraph } from "@/components/intel/family-tree";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import type { Order } from "@/lib/types/domain";
import { escrowStatus } from "@/lib/deal/escrow";
import { MilestoneEscrow } from "./milestone-escrow";
import { useSelectedParcel } from "@/lib/parcel/context";
import { advocateSla, estimatedCompletion, formatCountdown } from "@/lib/deal/schedule";
import { stageEvidence } from "@/lib/deal/evidence";
import { WATCHDOG_ANNUAL_FEE } from "@/lib/rule-engine/cost";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/utils";

type Filter = "ALL" | "ACTIVE" | "CLEAR" | "ACTION";

const needsAction = (o: Order) =>
  o.stages.some((s) => s.status === "BLOCKED") ||
  o.certificate?.verdict === "NEEDS_ACTION" ||
  o.certificate?.verdict === "RED_FLAG" ||
  Object.values(o.checklist).some((c) => c.answer === "FAIL");
const isClear = (o: Order) => o.certificate?.verdict === "CLEAR";
const isActive = (o: Order) => o.mutation?.status !== "CERTIFIED" && !o.consent.withdrawnAt;
const FILTERS: Array<{ k: Filter; label: DictKey; test: (o: Order) => boolean }> = [
  { k: "ALL", label: "tracker.filter.all", test: () => true },
  { k: "ACTIVE", label: "tracker.filter.active", test: isActive },
  { k: "CLEAR", label: "tracker.filter.clear", test: isClear },
  { k: "ACTION", label: "tracker.filter.action", test: needsAction },
];

/** Re-render every `ms` for live countdowns. */
function useNow(ms = 30_000) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export function DealTracker({ plots, initialRecordId }: { plots: PlotOption[]; initialRecordId?: string }) {
  const { t } = useI18n();
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(Boolean(initialRecordId));
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("ALL");
  // No ?record: follow the app-wide active plot (select its order, or pre-pick it in the form).
  const { parcel } = useSelectedParcel();
  const ctxRecord = !initialRecordId && parcel?.recordId && plots.some((p) => p.id === parcel.recordId) ? parcel.recordId : undefined;
  const formRecord = initialRecordId ?? ctxRecord;
  const followed = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!orders || !ctxRecord || followed.current === ctxRecord) return;
    followed.current = ctxRecord;
    const match = orders.find((o) => o.recordId === ctxRecord);
    if (match) {
      setSelectedId(match.id);
      setFilter("ALL");
    }
  }, [orders, ctxRecord]);

  const load = React.useCallback(async () => {
    try {
      const r = await api<{ orders: Order[] }>("/api/orders");
      setOrders(r.orders);
      setSelectedId((cur) => cur ?? r.orders[0]?.id ?? null);
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const upsert = (o: Order) => {
    setOrders((list) => {
      const rest = (list ?? []).filter((x) => x.id !== o.id);
      return [o, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
    setSelectedId(o.id);
  };

  const selected = orders?.find((o) => o.id === selectedId) ?? null;
  const visible = orders?.filter(FILTERS.find((f) => f.k === filter)!.test) ?? null;

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <ClipboardCheck className="size-4" /> {t("nav.tracker")}
          </p>
          <h1 className="mt-1.5 min-h-[2.5em] text-3xl font-extrabold leading-tight text-brand-900 sm:min-h-0 sm:text-4xl">{t("tracker.title")}</h1>
          <p className="mt-1 min-h-[2.5rem] max-w-2xl text-sm text-muted-foreground sm:min-h-0">{t("tracker.subtitle")}</p>
        </div>
        <SampleReportModal />
      </div>
      <TrustStrip className="mt-5 min-h-[8.125rem] content-center sm:min-h-[4.625rem] xl:min-h-0" />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <aside className="space-y-5 lg:sticky lg:top-28">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-base">{t("tracker.newOrder")}</CardTitle>
                <CardDescription>{t("tracker.sla")}</CardDescription>
              </div>
              <Button variant={showForm ? "ghost" : "default"} size="sm" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>
                {showForm ? t("common.hide") : <><Plus /> {t("tracker.orderBtn")}</>}
              </Button>
            </CardHeader>
            <AnimatePresence initial={false}>
              {showForm && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <CardContent>
                    <OrderForm
                      key={formRecord ?? "blank"}
                      plots={plots}
                      initialRecordId={formRecord}
                      onCreated={(o) => {
                        upsert(o);
                        setShowForm(false);
                        setFilter("ALL");
                      }}
                    />
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("tracker.orders")}</CardTitle>
              <div className="flex flex-wrap gap-1.5 pt-2" role="tablist" aria-label="Filter orders">
                {FILTERS.map((f) => {
                  const n = orders?.filter(f.test).length ?? 0;
                  const on = filter === f.k;
                  return (
                    <button
                      key={f.k}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setFilter(f.k)}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition",
                        on ? "border-brand-800 bg-brand-800 text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-800",
                      )}
                    >
                      {t(f.label)}
                      <span className={cn("num rounded-full px-1.5 text-[10px]", on ? "bg-white/20" : "bg-slate-100")}>{n}</span>
                    </button>
                  );
                })}
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {loadError && (
                <p className="text-sm text-flag">
                  {loadError} <button className="underline" onClick={load}>{t("common.retry")}</button>
                </p>
              )}
              {!orders && !loadError && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> {t("common.loading")}
                </p>
              )}
              {visible?.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{t("tracker.noOrders")}</p>}
              <AnimatePresence initial={false}>
                {visible?.map((o) => (
                  <motion.div key={o.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <OrderRow order={o} selected={selectedId === o.id} onSelect={() => setSelectedId(o.id)} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0">
          {selected ? (
            <OrderDetail key={selected.id} order={selected} onChange={upsert} />
          ) : orders && orders.length > 0 ? null : (
            <Card className="flex min-h-[300px] items-center justify-center p-8 text-center text-sm text-muted-foreground">{t("tracker.noOrders")}</Card>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderRow({ order: o, selected, onSelect }: { order: Order; selected: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  const done = o.stages.filter((s) => s.status === "DONE").length;
  const blocked = o.stages.some((s) => s.status === "BLOCKED");
  const esc = escrowStatus(o);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected}
      className={cn(
        "w-full rounded-xl border p-3.5 text-left transition-all",
        selected ? "border-brand-700 bg-brand-50/70 shadow-sm ring-1 ring-brand-700" : "border-slate-200/80 bg-white hover:border-brand-300 hover:shadow-sm",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-brand-900">{o.plotLabel}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <span className="num">{o.id}</span> · {formatDate(o.createdAt)}
          </p>
        </div>
        {o.certificate ? (
          <RiskChip
            verdict={o.certificate.verdict}
            label={t(o.certificate.verdict === "RED_FLAG" ? "severity.BLOCK" : `verdict.${o.certificate.verdict}`)}
            size="sm"
            className="shrink-0"
          />
        ) : needsAction(o) ? (
          <RiskChip verdict="NEEDS_ACTION" label={t("tracker.filter.action")} size="sm" className="shrink-0" />
        ) : null}
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <Progress value={(done / 6) * 100} className="h-1.5 flex-1 bg-slate-100" indicatorClassName={blocked ? "bg-flag" : "bg-clear"} />
        <span className="num shrink-0 text-[11px] font-semibold text-slate-600">
          {done}/6 {t("tracker.steps")}
        </span>
      </div>
      {esc.state !== "NONE" && (
        <span
          className={cn(
            "mt-2.5 inline-flex h-6 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold ring-1 ring-inset",
            esc.state === "RELEASED" ? "bg-clear-soft text-clear ring-clear-ring" : esc.state === "REFUND_ELIGIBLE" ? "bg-flag-soft text-flag ring-flag-ring" : "bg-brand-50 text-brand-800 ring-brand-200",
          )}
        >
          {esc.state === "RELEASED" ? <Unlock className="size-3" /> : <Lock className="size-3" />}
          <span className="num">{formatINR(esc.tokenAmount)}</span>
          <span className="truncate">{t(esc.state === "RELEASED" ? "escrow.released" : esc.state === "REFUND_ELIGIBLE" ? "escrow.refund" : "escrow.locked")}</span>
        </span>
      )}
    </button>
  );
}

function OrderDetail({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { t } = useI18n();
  const [lookup, setLookup] = React.useState<LookupResponse | null>(null);
  const [treeOpen, setTreeOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    api<LookupResponse>(`/api/lookup?id=${encodeURIComponent(order.recordId)}`)
      .then((r) => !cancelled && setLookup(r))
      .catch(() => !cancelled && setLookup(null));
    return () => {
      cancelled = true;
    };
  }, [order.recordId]);

  const evidence = React.useMemo(() => (lookup ? stageEvidence(order, lookup.record) : null), [order, lookup]);

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="text-xl">{order.plotLabel}</CardTitle>
              <CardDescription>
                Order <span className="num">{order.id}</span> · paid <span className="num">{formatINR(order.amountPaid)}</span> (<span className="num">{order.paymentRef}</span>)
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" asChild>
              <Link href={`/report/quick?id=${order.recordId}`}>
                {t("nav.quick")} <ExternalLink />
              </Link>
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {order.products.map((p) => (
              <Badge key={p} variant="secondary">{t(`product.${p}`)}</Badge>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <KpiStrip order={order} />
        </CardContent>
      </Card>

      <MilestoneEscrow order={order} intel={lookup?.intel ?? null} />

      <WatchdogCard order={order} onChange={onChange} />

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{t("tracker.timeline")}</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setTreeOpen(true)} disabled={!lookup}>
            <GitFork /> {t("tracker.familyTree")}
          </Button>
        </CardHeader>
        <CardContent>
          <DealTimeline order={order} onChange={onChange} evidence={evidence} onViewFamilyTree={lookup ? () => setTreeOpen(true) : undefined} />
        </CardContent>
      </Card>

      <Dialog open={treeOpen} onOpenChange={setTreeOpen}>
        <DialogContent
          className="max-h-[90vh] max-w-4xl overflow-y-auto"
          onOpenAutoFocus={(e) => {
            // Focus the dialog itself rather than the first glossary term (which would pop its tooltip).
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("ws.family")}</DialogTitle>
            <DialogDescription>{order.plotLabel}</DialogDescription>
          </DialogHeader>
          {lookup && <FamilyTreeGraph nodes={lookup.intel.familyTree} stateCode={order.stateCode} />}
        </DialogContent>
      </Dialog>

      {order.certificate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileCheck2 className="size-5" /> Advocate&apos;s Title Certificate</CardTitle>
          </CardHeader>
          <CardContent>
            <CertificateView orderId={order.id} certificate={order.certificate} />
          </CardContent>
        </Card>
      )}

      {order.assignedSurveyor && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Ruler className="size-5" /> Ground survey</CardTitle>
            <CardDescription>{order.assignedSurveyor.name} · Licence <span className="num">{order.assignedSurveyor.licenceNo}</span></CardDescription>
          </CardHeader>
          <CardContent>
            {order.survey ? (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <Item k="Measured area" v={`${formatNumber(order.survey.measuredAreaSqm, 1)} sq.m`} />
                <Item k="Boundary matches record" v={order.survey.boundaryMatch ? "Yes" : "No"} bad={!order.survey.boundaryMatch} />
                <Item k="Encroachment" v={order.survey.encroachmentFound ? "Found" : "None"} bad={order.survey.encroachmentFound} />
                <Item k="Access road" v={order.survey.accessRoad ? "Available" : "Not available"} bad={!order.survey.accessRoad} />
                <p className="text-muted-foreground sm:col-span-2">{order.survey.remarks}</p>
                <p className="text-xs text-muted-foreground sm:col-span-2">Submitted {formatDateTime(order.survey.submittedAt)}</p>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Visit being scheduled. The surveyor will call you 24 hours before arriving.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileText className="size-5" /> {t("tracker.documents")}</CardTitle>
          <CardDescription>Share the seller&apos;s title deeds, 7/12 / RTC, tax receipts and IDs.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {order.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {order.documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-brand-800">{d.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {d.kind.replace("_", " ").toLowerCase()} · {(d.sizeBytes / 1024).toFixed(0)} KB · by {d.uploadedBy.toLowerCase()} · {formatDate(d.uploadedAt)}
                    </span>
                  </span>
                  <span className="num text-[10px] text-muted-foreground" title={d.sha256}>sha256 {d.sha256.slice(0, 10)}…</span>
                </li>
              ))}
            </ul>
          )}
          <DocumentUpload order={order} uploadedBy="BUYER" onUploaded={onChange} />
        </CardContent>
      </Card>

      <ConsentPanel order={order} onChange={onChange} />
      <AuditTrail order={order} />
    </div>
  );
}

function KpiStrip({ order }: { order: Order }) {
  const { t, L } = useI18n();
  const now = useNow();
  const esc = escrowStatus(order);
  const sla = advocateSla(order, now);
  const eta = estimatedCompletion(order, now);
  const active = order.stages.find((s) => s.status === "ACTIVE" || s.status === "BLOCKED");

  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Kpi icon={Landmark} label={t("kpi.escrow")}>
        {esc.state === "NONE" ? (
          <p className="text-sm font-semibold text-slate-500">{t("escrow.none")}</p>
        ) : (
          <>
            <p className="text-sm font-bold text-brand-900">{t("escrow.gateOf").replace("{n}", String(esc.unlockedCount))}</p>
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {esc.gates.map((g) => (
                <span key={g.key} title={L(g.label)} className={cn("h-1.5 flex-1 rounded-full", g.unlocked ? "bg-clear" : esc.state === "REFUND_ELIGIBLE" ? "bg-flag/30" : "bg-slate-200")} />
              ))}
            </div>
            <ul className="mt-2 space-y-0.5">
              {esc.gates.map((g, i) => (
                <li key={g.key} className={cn("flex items-center gap-1.5 text-[11px]", g.unlocked ? "text-clear" : "text-slate-500")}>
                  {g.unlocked ? <Unlock className="size-3" /> : <Lock className="size-3" />} {i + 1}. {L(g.label)}
                </li>
              ))}
            </ul>
            <p className={cn("mt-2 text-xs font-semibold", esc.state === "REFUND_ELIGIBLE" ? "text-flag" : esc.state === "RELEASED" ? "text-clear" : "text-brand-700")}>
              <span className="num">{formatINR(esc.tokenAmount)}</span>{" "}
              {t(esc.state === "RELEASED" ? "escrow.released" : esc.state === "REFUND_ELIGIBLE" ? "escrow.refund" : "escrow.locked")}
            </p>
          </>
        )}
      </Kpi>

      <Kpi icon={Gavel} label={t("kpi.advocate")}>
        {order.assignedAdvocate ? (
          <>
            <p className="truncate text-sm font-bold text-brand-900">{order.assignedAdvocate.name}</p>
            <p className="num mt-0.5 text-[11px] text-slate-600">{order.assignedAdvocate.enrolmentNo}</p>
            <p className="truncate text-[11px] text-muted-foreground">{order.assignedAdvocate.barCouncil}</p>
            {sla && (
              <span
                className={cn(
                  "mt-2.5 inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold ring-1 ring-inset",
                  sla.state === "MET" ? "bg-clear-soft text-clear ring-clear-ring" : sla.state === "RUNNING" ? (sla.msLeft < 86_400_000 ? "bg-action-soft text-action ring-action-ring" : "bg-brand-50 text-brand-800 ring-brand-200") : "bg-flag-soft text-flag ring-flag-ring",
                )}
              >
                <Timer className="size-3" />
                {sla.state === "MET" ? (
                  "SLA met"
                ) : sla.state === "LATE" ? (
                  "Delivered late"
                ) : (
                  <>
                    {t("kpi.slaLeft")} <span className="num">{formatCountdown(sla.msLeft)}</span> {sla.state === "OVERDUE" ? "overdue" : "left"}
                  </>
                )}
              </span>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Not on this order</p>
        )}
      </Kpi>

      <Kpi icon={CalendarClock} label={t("kpi.eta")}>
        {eta ? (
          <>
            <p className="num text-lg font-semibold text-brand-900">{formatDate(eta.toISOString())}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Name certified on the record</p>
          </>
        ) : (
          <p className="text-sm font-semibold text-flag">On hold — title flagged</p>
        )}
        {active && (
          <p className="mt-2.5 text-[11px] text-slate-600">
            Now: <span className="font-semibold text-brand-800">{t(`stage.${active.key}`)}</span>
          </p>
        )}
      </Kpi>
    </div>
  );
}

function Kpi({ icon: Icon, label, children }: { icon: typeof Lock; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/70 p-3.5">
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
        <Icon className="size-3.5 text-brand-500" /> {label}
      </p>
      {children}
    </div>
  );
}

function WatchdogCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const on = Boolean(order.watchdog?.enabled);
  const eligible = Boolean(order.registration);
  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body: { action: "SET_WATCHDOG", enabled: !on } });
      onChange(r.order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className={cn("overflow-hidden", on && "border-emerald-300")}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className={cn("relative flex size-12 shrink-0 items-center justify-center rounded-2xl", on ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500")}>
          {on && <span className="absolute inset-0 animate-pulse-ring rounded-2xl bg-emerald-500" aria-hidden />}
          <ShieldCheck className="relative size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-display text-base font-bold text-brand-900">
            {t("watchdog.title")}
            <span className="num rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200">
              {formatINR(WATCHDOG_ANNUAL_FEE)}/yr
            </span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("watchdog.sub")}</p>
          {on && order.watchdog && (
            <p className="mt-1.5 text-xs text-clear">
              {t("watchdog.activeSince").replace("{since}", formatDate(order.watchdog.since)).replace("{renews}", formatDate(order.watchdog.renewsOn))} · {order.watchdog.monitors.join(", ").toLowerCase()}
            </p>
          )}
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700"><Globe2 className="size-3.5" /> {t("watchdog.nri")}</p>
          {!eligible && <p className="mt-1.5 text-xs text-slate-500">{t("watchdog.eligible")}</p>}
          {error && <p className="mt-1.5 text-xs text-flag">{error}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t("watchdog.title")}
          disabled={busy || (!eligible && !on)}
          onClick={toggle}
          className={cn(
            "relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            on ? "bg-emerald-600" : "bg-slate-300",
          )}
        >
          <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("absolute top-1 size-5 rounded-full bg-white shadow", on ? "right-1" : "left-1")} />
        </button>
      </div>
      <p className="border-t border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] text-muted-foreground">{t("watchdog.demo")}</p>
    </Card>
  );
}

function AuditTrail({ order }: { order: Order }) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const items = [...order.audit].reverse();
  return (
    <Card>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 p-5 text-left">
        <span className="flex items-center gap-2 font-display text-base font-bold text-brand-900">
          <History className="size-4 text-brand-500" /> {t("tracker.audit")}
          <span className="num rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-600">{order.audit.length}</span>
        </span>
        <ChevronDown className={cn("size-4 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <ol className="space-y-0 border-t border-slate-100 px-5 py-3">
              {items.map((e, i) => (
                <li key={i} className="grid grid-cols-[auto_1fr] gap-x-3 border-b border-dashed border-slate-100 py-2 text-sm last:border-0 sm:grid-cols-[9.5rem_6rem_1fr]">
                  <span className="num text-[11px] text-slate-500">{formatDateTime(e.at)}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">{e.actor.toLowerCase()}</span>
                  <span className="col-span-2 min-w-0 sm:col-span-1">
                    <span className="num text-xs font-semibold text-brand-900">{e.action}</span>
                    {e.detail && <span className="block truncate text-xs text-muted-foreground">{e.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <p className="border-t border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] text-muted-foreground">Append-only: entries are never edited or deleted.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function ConsentPanel({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = React.useState(false);
  const withdraw = async () => {
    setBusy(true);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body: { action: "WITHDRAW_CONSENT" } });
      onChange(r.order);
    } finally {
      setBusy(false);
    }
  };
  const active = !order.consent.withdrawnAt;
  return (
    <Card className={active ? "" : "border-flag-ring"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {active ? <Lock className="size-4" /> : <ShieldOff className="size-4 text-flag" />} {t("consent.title")}
        </CardTitle>
        <CardDescription>
          Notice {order.consent.noticeVersion} · granted {formatDateTime(order.consent.grantedAt)}
          {order.consent.withdrawnAt && <> · <span className="text-flag">withdrawn {formatDateTime(order.consent.withdrawnAt)}</span></>}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1.5">
          {order.consent.purposes.map((p) => <Badge key={p} variant={active ? "clear" : "outline"}>{p.replaceAll("_", " ").toLowerCase()}</Badge>)}
          {order.consent.declined.map((p) => <Badge key={p} variant="outline" className="text-muted-foreground line-through">{p.replaceAll("_", " ").toLowerCase()}</Badge>)}
        </div>
        {active && (
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="text-flag">
                <Trash2 /> {t("consent.withdraw")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Withdraw consent?</DialogTitle>
                <DialogDescription>
                  We will stop processing your documents and erase the files you uploaded. The advocate cannot complete the title report without them.
                  Records we must keep by law (invoice, consent log) are retained.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="destructive" onClick={withdraw} disabled={busy}>
                    {busy && <Loader2 className="animate-spin" />} Withdraw & erase
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  );
}

function Item({ k, v, bad }: { k: string; v: string; bad?: boolean }) {
  return (
    <div className="flex justify-between gap-3 rounded-md bg-alabaster px-3 py-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={bad ? "font-semibold text-flag" : "font-medium text-brand-800"}>{v}</dd>
    </div>
  );
}
