"use client";

import * as React from "react";
import { Briefcase, Gavel, Handshake, LayoutDashboard, Loader2, Ruler, Scale, ShieldCheck, UserPlus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdvocateWorkbench } from "./advocate-workbench";
import { SurveyorWorkbench } from "./surveyor-workbench";
import { PartnerOnboarding } from "./partner-onboarding";
import { ChannelWorkspace, CHANNEL_PARTNERS } from "./channel-workspace";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { ADVOCATES, SURVEYORS } from "@/lib/data/partners";
import { CHECKLIST } from "@/lib/data/checklist";
import type { Order } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn, formatDate } from "@/lib/utils";

type Role = "ADVOCATE" | "SURVEYOR" | "CHANNEL";
type View = "WORKSPACE" | "JOIN";

/** Data minimisation: partners see the buyer's initials only. */
const mask = (name: string) => name.split(/\s+/).map((p) => `${p[0]}.`).join(" ");

export function PartnerPortal({ initialOrderId }: { initialOrderId?: string }) {
  const { t } = useI18n();
  const [role, setRole] = React.useState<Role>("ADVOCATE");
  const [view, setView] = React.useState<View>("WORKSPACE");
  const [partnerIdx, setPartnerIdx] = React.useState(0);
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(initialOrderId ?? null);
  const [dossier, setDossier] = React.useState<LookupResponse | null>(null);

  React.useEffect(() => {
    api<{ orders: Order[] }>("/api/orders").then((r) => {
      setOrders(r.orders);
      if (initialOrderId) {
        const o = r.orders.find((x) => x.id === initialOrderId);
        const idx = o?.assignedAdvocate ? ADVOCATES.findIndex((a) => a.enrolmentNo === o.assignedAdvocate?.enrolmentNo) : -1;
        if (idx >= 0) setPartnerIdx(idx);
      }
    });
  }, [initialOrderId]);

  const partners: readonly ((typeof ADVOCATES)[number] | (typeof SURVEYORS)[number] | (typeof CHANNEL_PARTNERS)[number])[] = role === "ADVOCATE" ? ADVOCATES : role === "SURVEYOR" ? SURVEYORS : CHANNEL_PARTNERS;
  const me = partners[Math.min(partnerIdx, partners.length - 1)];
  const queue = (orders ?? []).filter((o) =>
    role === "ADVOCATE"
      ? o.assignedAdvocate?.enrolmentNo === (me as (typeof ADVOCATES)[number]).enrolmentNo
      : role === "SURVEYOR"
        ? o.assignedSurveyor?.licenceNo === (me as (typeof SURVEYORS)[number]).licenceNo
        : false,
  );
  const selected = queue.find((o) => o.id === selectedId) ?? queue[0] ?? null;

  const recordId = selected?.recordId;
  React.useEffect(() => {
    if (!recordId) {
      setDossier(null);
      return;
    }
    let cancelled = false;
    setDossier(null);
    api<LookupResponse>(`/api/lookup?id=${recordId}`)
      .then((d) => {
        if (!cancelled) setDossier(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [recordId]);

  const upsert = (o: Order) => setOrders((list) => (list ?? []).map((x) => (x.id === o.id ? o : x)));

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-500">
            <Briefcase className="size-4" /> {t("nav.partner")}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-brand-700 sm:text-4xl">{t("partner.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("partner.subtitle")}</p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Tabs value={view} onValueChange={(v) => setView(v as View)}>
            <TabsList>
              <TabsTrigger value="WORKSPACE"><LayoutDashboard /> {t("po.view.workspace")}</TabsTrigger>
              <TabsTrigger value="JOIN"><UserPlus /> {t("po.view.join")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={role} onValueChange={(v) => { setRole(v as Role); setPartnerIdx(0); setSelectedId(null); }}>
            <TabsList>
              <TabsTrigger value="ADVOCATE"><Gavel /> {t("po.role.ADVOCATE")}</TabsTrigger>
              <TabsTrigger value="SURVEYOR"><Ruler /> {t("po.role.SURVEYOR")}</TabsTrigger>
              <TabsTrigger value="CHANNEL"><Handshake /> {t("po.role.CHANNEL")}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
        <Scale className="mt-0.5 size-5 shrink-0" />
        <p>{t(`po.notice.${role}` as DictKey)} {t("po.dpdp")}</p>
      </div>

      {view === "JOIN" ? (
        <div className="mt-6">
          <PartnerOnboarding role={role} />
        </div>
      ) : (

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-2 p-4 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("po.signedIn")}</p>
              <NativeSelect value={partnerIdx} onChange={(e) => { setPartnerIdx(Number(e.target.value)); setSelectedId(null); }}>
                {partners.map((p, i) => (
                  <option key={p.id} value={i}>{p.name} · {"stateCode" in p ? p.stateCode : p.type}</option>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">
                {"enrolmentNo" in me ? `${me.enrolmentNo} · ${me.barCouncil}` : "licenceNo" in me ? `${t("po.licence")} ${me.licenceNo}` : `${t("po.code")} ${me.code}`}
              </p>
            </CardContent>
          </Card>
          {role !== "CHANNEL" && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("partner.queue")} ({queue.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {!orders && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {t("common.loading")}</p>}
              {orders && queue.length === 0 && <p className="text-sm text-muted-foreground">{t("po.emptyQueue").replace("{state}", "stateCode" in me && me.stateCode === "KA" ? "Karnataka" : "Maharashtra")}</p>}
              {queue.map((o) => {
                const answered = CHECKLIST.filter((c) => o.checklist[c.id]?.answer).length;
                const done = role === "ADVOCATE" ? Boolean(o.certificate) : Boolean(o.survey);
                return (
                  <button
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className={cn("w-full rounded-lg border p-3 text-left transition hover:border-brand-300", selected?.id === o.id && "border-brand-600 bg-brand-50 ring-1 ring-brand-600")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-brand-800">{o.plotLabel}</p>
                      <Badge variant={done ? "clear" : "action"}>{done ? t("po.done") : t("po.open")}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {o.id} · {t("cp.buyer")} {mask(o.buyer.name)} · {formatDate(o.createdAt)}
                    </p>
                    {role === "ADVOCATE" && <Progress value={(answered / 12) * 100} className="mt-2 h-1.5" />}
                  </button>
                );
              })}
            </CardContent>
          </Card>
          )}
          <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-clear" /> {t("po.audit")}
          </p>
        </div>

        <div>
          {role === "CHANNEL" ? (
            <ChannelWorkspace partnerIdx={partnerIdx} orders={orders} />
          ) : selected ? (
            role === "ADVOCATE" ? (
              <AdvocateWorkbench key={selected.id} order={selected} dossier={dossier} onChange={upsert} />
            ) : (
              <SurveyorWorkbench key={`${selected.id}-${dossier ? "d" : "n"}`} order={selected} dossier={dossier} onChange={upsert} />
            )
          ) : (
            <Card className="flex min-h-[300px] items-center justify-center p-8 text-center text-sm text-muted-foreground">{t("po.select")}</Card>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
