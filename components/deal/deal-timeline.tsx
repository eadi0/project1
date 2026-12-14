"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Ban, Check, Database, FileSearch, Gavel, Landmark, Loader2, RefreshCcw, Scale, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Term } from "@/components/glossary/term";
import { api } from "@/lib/api/client";
import type { Order, Stage, StageKey } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatDateTime } from "@/lib/utils";

const ICON: Record<StageKey, typeof Database> = {
  PUBLIC_RECORD_PULL: Database,
  EC_SEARCH_30Y: FileSearch,
  ECOURTS_CHECK: Scale,
  ADVOCATE_SIGNOFF: Gavel,
  SRO_REGISTRATION: Landmark,
  MUTATION_TRACKER: RefreshCcw,
};

const DESC: Record<StageKey, React.ReactNode> = {
  PUBLIC_RECORD_PULL: <>Record of Rights, <Term id="mutation">mutation</Term> register, <Term id="bhu-naksha">map</Term> and <Term id="ulpin">ULPIN</Term> fetched.</>,
  EC_SEARCH_30Y: <>Advocate searches 30 years of <Term id="sro">Sub-Registrar</Term> index for every sale, mortgage or lease (<Term id="encumbrance-certificate">EC</Term>).</>,
  ECOURTS_CHECK: <><Term id="ecourts">e-Courts</Term>, DRT and revenue-court search against survey no. and every owner.</>,
  ADVOCATE_SIGNOFF: <>Empanelled advocate signs the title certificate after the 12-point checklist.</>,
  SRO_REGISTRATION: <>Sale deed executed and registered; stamp duty paid; <Term id="tds-194ia">TDS</Term> deposited.</>,
  MUTATION_TRACKER: <>Your name entered via <Term id="ferfar">Ferfar</Term> / <Term id="khata">Khata</Term> transfer; 15-day objection window tracked.</>,
};

export function DealTimeline({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { t } = useI18n();
  return (
    <ol className="relative">
      {order.stages.map((s, i) => {
        const Icon = ICON[s.key];
        const last = i === order.stages.length - 1;
        return (
          <motion.li
            key={s.key}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="relative flex gap-4 pb-6"
          >
            {!last && (
              <span
                className={cn("absolute left-5 top-11 h-[calc(100%-2.75rem)] w-0.5", s.status === "DONE" ? "bg-clear" : "bg-border")}
                aria-hidden
              />
            )}
            <StageDot stage={s} Icon={Icon} />
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn("font-semibold", s.status === "PENDING" ? "text-muted-foreground" : "text-brand-800")}>
                  {i + 1}. {t(`stage.${s.key}`)}
                </p>
                <StatusPill status={s.status} />
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{DESC[s.key]}</p>
              {s.note && <p className="mt-1 text-sm text-brand-700">{s.note}</p>}
              {s.completedAt && <p className="mt-0.5 text-xs text-muted-foreground">Completed {formatDateTime(s.completedAt)}</p>}
              {s.status === "ACTIVE" && <StageAction order={order} stage={s.key} onChange={onChange} />}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

function StageDot({ stage, Icon }: { stage: Stage; Icon: typeof Database }) {
  const base = "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2";
  if (stage.status === "DONE")
    return (
      <span className={cn(base, "border-clear bg-clear text-white")}>
        <Check className="size-5" strokeWidth={3} />
      </span>
    );
  if (stage.status === "BLOCKED")
    return (
      <span className={cn(base, "border-flag bg-flag-soft text-flag")}>
        <Ban className="size-5" />
      </span>
    );
  if (stage.status === "ACTIVE")
    return (
      <span className={cn(base, "border-brand-700 bg-card text-brand-700")}>
        <span className="absolute inset-0 animate-ping rounded-full border-2 border-brand-400 opacity-40" />
        <Icon className="size-5" />
      </span>
    );
  return (
    <span className={cn(base, "border-border bg-card text-muted-foreground")}>
      <Icon className="size-5" />
    </span>
  );
}

function StatusPill({ status }: { status: Stage["status"] }) {
  const map = {
    DONE: { v: "clear" as const, l: "Done" },
    ACTIVE: { v: "action" as const, l: "In progress" },
    PENDING: { v: "outline" as const, l: "Pending" },
    BLOCKED: { v: "flag" as const, l: "Blocked" },
  }[status];
  return <Badge variant={map.v}>{map.l}</Badge>;
}

function StageAction({ order, stage, onChange }: { order: Order; stage: StageKey; onChange: (o: Order) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [docNo, setDocNo] = React.useState("");
  const [sro, setSro] = React.useState(order.stateCode === "KA" ? "Sub-Registrar, Attibele" : "Sub-Registrar Haveli No. 3, Pune");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [entry, setEntry] = React.useState(order.mutation?.entryNumber?.startsWith("Awaiting") ? "" : order.mutation?.entryNumber ?? "");

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body });
      onChange(r.order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (stage === "EC_SEARCH_30Y" || stage === "ECOURTS_CHECK" || stage === "ADVOCATE_SIGNOFF") {
    if (!order.assignedAdvocate) return <p className="mt-2 text-sm text-muted-foreground">Add a title report to this deal to unlock advocate searches.</p>;
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-secondary/60 p-3 text-sm">
        <Gavel className="size-4 text-brand-600" />
        <span>
          With <strong>{order.assignedAdvocate.name}</strong> — typical turnaround 3–5 working days.
        </span>
        <Button size="sm" variant="outline" asChild className="ml-auto">
          <Link href={`/partner-portal?order=${order.id}`}>Open in Partner Portal (demo)</Link>
        </Button>
      </div>
    );
  }

  if (stage === "SRO_REGISTRATION") {
    return (
      <form
        className="mt-3 grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void patch({ action: "RECORD_REGISTRATION", documentNo: docNo, sro, registeredAt: new Date(`${date}T10:00:00`).toISOString() });
        }}
      >
        <div className="space-y-1">
          <Label className="text-xs">Registered document no.</Label>
          <Input value={docNo} onChange={(e) => setDocNo(e.target.value)} placeholder="e.g. HVL3-15521/2026" required minLength={3} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Sub-Registrar office</Label>
          <Input value={sro} onChange={(e) => setSro(e.target.value)} required minLength={3} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Date</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required max={new Date().toISOString().slice(0, 10)} />
        </div>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Stamp />} Mark registered
        </Button>
        {error && <p className="text-xs text-flag sm:col-span-4">{error}</p>}
      </form>
    );
  }

  if (stage === "MUTATION_TRACKER" && order.mutation) {
    const steps = ["APPLIED", "NOTICE_ISSUED", "CERTIFIED"] as const;
    const idx = steps.indexOf(order.mutation.status);
    return (
      <div className="mt-3 space-y-3 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2">
          {steps.map((st, i) => (
            <React.Fragment key={st}>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", i <= idx ? "bg-clear-soft text-clear" : "bg-muted text-muted-foreground")}>
                {st === "APPLIED" ? "Applied" : st === "NOTICE_ISSUED" ? "15-day notice" : "Certified"}
              </span>
              {i < steps.length - 1 && <span className={cn("h-0.5 flex-1", i < idx ? "bg-clear" : "bg-border")} />}
            </React.Fragment>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">{order.stateCode === "KA" ? "MR number" : "Ferfar entry no."}</Label>
            <Input value={entry} onChange={(e) => setEntry(e.target.value)} placeholder={order.stateCode === "KA" ? "MR 341/2026-27" : "Ferfar 24410"} className="w-48" />
          </div>
          {idx < 1 && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ action: "UPDATE_MUTATION", entryNumber: entry, status: "NOTICE_ISSUED" })}>
              Notice issued
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={() => patch({ action: "UPDATE_MUTATION", entryNumber: entry, status: "CERTIFIED" })}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Mark certified
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Last update {formatDateTime(order.mutation.updatedAt)}. Download the updated record once certified and keep it with your sale deed.
        </p>
        {error && <p className="text-xs text-flag">{error}</p>}
      </div>
    );
  }
  return null;
}
