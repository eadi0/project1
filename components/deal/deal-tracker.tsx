"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardCheck, ExternalLink, FileCheck2, FileText, Loader2, Lock, Plus, Ruler, ShieldOff, Trash2 } from "lucide-react";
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
import { api } from "@/lib/api/client";
import type { Order } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/utils";

export function DealTracker({ plots, initialRecordId }: { plots: PlotOption[]; initialRecordId?: string }) {
  const { t } = useI18n();
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(Boolean(initialRecordId));
  const [loadError, setLoadError] = React.useState<string | null>(null);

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

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-500">
            <ClipboardCheck className="size-4" /> {t("nav.tracker")}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-700 sm:text-4xl">{t("tracker.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("tracker.subtitle")}</p>
        </div>
        <SampleReportModal />
      </div>
      <TrustStrip className="mt-5" />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>{t("tracker.newOrder")}</CardTitle>
                <CardDescription>Full due diligence, delivered in 3–5 working days.</CardDescription>
              </div>
              <Button variant={showForm ? "ghost" : "default"} size="sm" onClick={() => setShowForm((s) => !s)}>
                {showForm ? "Hide" : <><Plus /> Order</>}
              </Button>
            </CardHeader>
            <AnimatePresence initial={false}>
              {showForm && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <CardContent>
                    <OrderForm
                      plots={plots}
                      initialRecordId={initialRecordId}
                      onCreated={(o) => {
                        upsert(o);
                        setShowForm(false);
                      }}
                    />
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("tracker.orders")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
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
              {orders?.length === 0 && <p className="text-sm text-muted-foreground">{t("tracker.noOrders")}</p>}
              {orders?.map((o) => {
                const done = o.stages.filter((s) => s.status === "DONE").length;
                const blocked = o.stages.some((s) => s.status === "BLOCKED");
                return (
                  <button
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className={cn(
                      "w-full rounded-lg border p-3 text-left transition hover:border-brand-300",
                      selectedId === o.id && "border-brand-600 bg-brand-50 ring-1 ring-brand-600",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-brand-800">{o.plotLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          {o.id} · {formatDate(o.createdAt)} · {formatINR(o.amountPaid)}
                        </p>
                      </div>
                      {o.certificate ? (
                        <Badge variant={o.certificate.verdict === "CLEAR" ? "clear" : o.certificate.verdict === "NEEDS_ACTION" ? "action" : "flag"}>
                          {o.certificate.verdict.replace("_", " ").toLowerCase()}
                        </Badge>
                      ) : (
                        <Badge variant="outline">{done}/6</Badge>
                      )}
                    </div>
                    <Progress value={(done / 6) * 100} className="mt-2 h-1.5" indicatorClassName={blocked ? "bg-flag" : "bg-clear"} />
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div>
          {selected ? <OrderDetail key={selected.id} order={selected} onChange={upsert} /> : orders && orders.length > 0 ? null : (
            <Card className="flex min-h-[300px] items-center justify-center p-8 text-center text-sm text-muted-foreground">{t("tracker.noOrders")}</Card>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderDetail({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>{order.plotLabel}</CardTitle>
              <CardDescription>
                Order {order.id} · paid {formatINR(order.amountPaid)} ({order.paymentRef})
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link href={`/report/quick?id=${order.recordId}`}>
                Quick Check <ExternalLink />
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
          <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("tracker.timeline")}</p>
          <DealTimeline order={order} onChange={onChange} />
        </CardContent>
      </Card>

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
            <CardDescription>{order.assignedSurveyor.name} · Licence {order.assignedSurveyor.licenceNo}</CardDescription>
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
                  <span className="font-mono text-[10px] text-muted-foreground" title={d.sha256}>sha256 {d.sha256.slice(0, 10)}…</span>
                </li>
              ))}
            </ul>
          )}
          <DocumentUpload order={order} uploadedBy="BUYER" onUploaded={onChange} />
        </CardContent>
      </Card>

      <ConsentPanel order={order} onChange={onChange} />
    </div>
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
