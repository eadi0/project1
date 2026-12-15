"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, Lock, LockOpen, OctagonAlert, Undo2, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { useStateTerminology } from "@/lib/state-rules/client";
import { escrowStatus } from "@/lib/deal/escrow";
import { buyerMilestones, type MilestoneStatus } from "@/lib/deal/milestones";
import type { FamilyNode, HazardOverlay, Order } from "@/lib/types/domain";
import { cn, formatINR } from "@/lib/utils";

const PACK_LGD: Record<string, number> = { MH: 27, KA: 29 };

const STATUS: Record<MilestoneStatus, { card: string; dot: string; pill: string }> = {
  DONE: { card: "border-clear-ring bg-clear-soft/40", dot: "bg-emerald-600 text-white", pill: "bg-clear-soft text-clear" },
  ACTIVE: { card: "border-brand-300 bg-white ring-2 ring-brand-100", dot: "bg-brand-800 text-white", pill: "bg-brand-50 text-brand-700" },
  PENDING: { card: "border-slate-200 bg-slate-50/50", dot: "bg-slate-200 text-slate-600", pill: "bg-slate-100 text-slate-600" },
  BLOCKED: { card: "border-flag-ring bg-flag-soft/40", dot: "bg-rose-600 text-white", pill: "bg-flag-soft text-flag" },
};

/** Stage 1–4 milestone gates the buyer's token escrow waits on. */
export function MilestoneEscrow({ order, intel }: { order: Order; intel: { familyTree: FamilyNode[]; hazards: HazardOverlay[] } | null }) {
  const { t, L } = useI18n();
  const terms = useStateTerminology(PACK_LGD[order.stateCode] ?? null);
  const ms = React.useMemo(() => buyerMilestones(order, intel), [order, intel]);
  const esc = escrowStatus(order);
  const fill = (s: string) => s.replace(/\{ror\}/g, terms.recordOfRights.short).replace(/\{mut\}/g, terms.mutationRecord.short);
  const done = ms.filter((m) => m.status === "DONE").length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{t("ms.title")}</CardTitle>
            <CardDescription>{t("ms.blurb")}</CardDescription>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              esc.state === "RELEASED" ? "bg-clear-soft text-clear" : esc.state === "REFUND_ELIGIBLE" ? "bg-flag-soft text-flag" : esc.state === "NONE" ? "bg-slate-100 text-slate-600" : "bg-action-soft text-action",
            )}
          >
            {esc.state === "RELEASED" ? <LockOpen className="size-3.5" /> : esc.state === "REFUND_ELIGIBLE" ? <Undo2 className="size-3.5" /> : <Lock className="size-3.5" />}
            {esc.state === "NONE" ? t("escrow.none") : `${formatINR(esc.tokenAmount)} · ${t(esc.state === "RELEASED" ? "escrow.released" : esc.state === "REFUND_ELIGIBLE" ? "escrow.refund" : "escrow.locked")}`}
          </span>
        </div>
        <div className="mt-3 flex h-1.5 gap-1" aria-hidden>
          {ms.map((m) => (
            <span key={m.key} className={cn("flex-1 rounded-full", m.status === "DONE" ? "bg-emerald-500" : m.status === "BLOCKED" ? "bg-rose-500" : m.status === "ACTIVE" ? "bg-brand-400" : "bg-slate-200")} />
          ))}
        </div>
        <p className="num mt-1.5 text-xs text-muted-foreground">{t("ms.progress").replace("{n}", String(done))}</p>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3 md:grid-cols-2">
          {ms.map((m, i) => (
            <motion.li key={m.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("rounded-xl border p-3.5", STATUS[m.status].card)}>
              <div className="flex items-start gap-2.5">
                <span className={cn("num flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", STATUS[m.status].dot)}>
                  {m.status === "DONE" ? <CheckCircle2 className="size-4" /> : m.status === "BLOCKED" ? <OctagonAlert className="size-4" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("ms.stage").replace("{n}", String(i + 1))}</p>
                  <p className="font-semibold leading-snug text-brand-900">{fill(L(m.title))}</p>
                </div>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[m.status].pill)}>{t(`ms.status.${m.status}` as DictKey)}</span>
              </div>
              <ul className="mt-2.5 space-y-1.5 pl-[2.375rem]">
                {m.checks.map((c) => (
                  <li key={c.id} className="flex gap-1.5 text-[13px] leading-snug">
                    {c.ok === true ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-clear" /> : c.ok === false ? <XCircle className="mt-0.5 size-3.5 shrink-0 text-flag" /> : <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-slate-400" />}
                    <span>
                      {fill(L(c.label))}
                      {c.detail && <span className="block text-xs text-muted-foreground">{L(c.detail)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              {m.gate && (
                <p className="mt-2.5 pl-[2.375rem] text-[11px] font-medium text-brand-700">
                  {t("ms.gate")}: {L(esc.gates.find((g) => g.key === m.gate)?.label)}
                </p>
              )}
            </motion.li>
          ))}
        </ol>
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {order.escrow ? t("ms.footer").replace("{provider}", order.escrow.provider) : t("ms.footerNone")}
        </p>
      </CardContent>
    </Card>
  );
}
