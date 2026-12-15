"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, FileSignature, Info, Loader2, MinusCircle, PenLine, Sparkles, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { VerdictBadge } from "@/components/status/verdict";
import { CertificateView } from "@/components/deal/certificate-view";
import { DocumentUpload } from "@/components/consent/document-upload";
import { checklistHints } from "./hints";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import { CHECKLIST } from "@/lib/data/checklist";
import { useStateTerminology } from "@/lib/state-rules/client";
import { localiseChecklistLabel, localiseChecklistText } from "@/lib/state-rules/checklist";
import type { ChecklistAnswer, Order, Verdict } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatINRCompact } from "@/lib/utils";

function previewVerdict(order: Order): Verdict {
  let v: Verdict = "CLEAR";
  for (const c of CHECKLIST) {
    if (order.checklist[c.id]?.answer === "FAIL") {
      if (c.critical) return "RED_FLAG";
      v = "NEEDS_ACTION";
    }
  }
  return v;
}

export function AdvocateWorkbench({ order, dossier, onChange }: { order: Order; dossier: LookupResponse | null; onChange: (o: Order) => void }) {
  // Checklist wording follows the plot's state: "7/12 Satbara", "RTC (Pahani)", "Ferfar", "MR"…
  const terms = useStateTerminology(dossier?.record.lgd?.stateCode);
  const { t, L } = useI18n();
  const [saving, setSaving] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState<Record<string, string>>(() => Object.fromEntries(CHECKLIST.map((c) => [c.id, order.checklist[c.id]?.note ?? ""])));
  const [opinion, setOpinion] = React.useState("");
  const [attest, setAttest] = React.useState(false);
  const [issuing, setIssuing] = React.useState(false);

  const hints = React.useMemo(() => (dossier ? checklistHints(dossier) : {}), [dossier]);
  const answered = CHECKLIST.filter((c) => order.checklist[c.id]?.answer).length;
  const locked = Boolean(order.certificate);
  const verdict = previewVerdict(order);

  const save = async (itemId: string, answer: ChecklistAnswer | null, note: string) => {
    setSaving(itemId);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body: { action: "SET_CHECKLIST", itemId, answer, note } });
      onChange(r.order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(null);
    }
  };

  const draftOpinion = () => {
    if (!dossier) return;
    const r = dossier.record;
    const fails = CHECKLIST.filter((c) => order.checklist[c.id]?.answer === "FAIL");
    const owners = r.owners.map((o) => o.name).join(", ");
    const base = `On examination of the Record of Rights, mutation entries and a 30-year search of the Sub-Registrar index, e-Courts and revenue courts for ${r.village}, ${r.taluka} (${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}), `;
    setOpinion(
      fails.length === 0
        ? `${base}I am of the opinion that the title of ${owners} is clear and marketable and free from encumbrances.`
        : `${base}I am of the opinion that the title of ${owners} is NOT marketable at present on account of: ${fails.map((f) => `${f.label.en}${order.checklist[f.id]?.note ? ` (${order.checklist[f.id]?.note})` : ""}`).join("; ")}. These defects must be cured before any consideration is paid.`,
    );
  };

  const issue = async () => {
    setIssuing(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, { method: "PATCH", body: { action: "ISSUE_CERTIFICATE", opinion } });
      onChange(r.order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div className="space-y-6">
      {dossier && (
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>Plot dossier</span>
              <VerdictBadge verdict={dossier.propertyCheck.verdict} short />
            </CardTitle>
            <CardDescription>
              {L(dossier.context.terminology.recordOfRights)} · ULPIN {dossier.record.ulpin} · {dossier.record.lastFetchedFrom}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid gap-2 sm:grid-cols-3">
              <Mini k="Class" v={dossier.record.landClass.replace("_", " ").toLowerCase()} />
              <Mini k="Area" v={`${dossier.record.areaSqm.toLocaleString("en-IN")} sq.m`} />
              <Mini k="Govt. value" v={formatINRCompact(dossier.context.circleValue)} />
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5" /> Rule-engine pre-screen ({dossier.propertyCheck.findings.filter((f) => f.severity !== "PASS").length} issues)
              </p>
              <ul className="space-y-1">
                {dossier.propertyCheck.findings.filter((f) => f.severity !== "PASS").map((f) => (
                  <li key={f.ruleId} className={cn("flex gap-2 rounded-md px-2.5 py-1.5", f.severity === "BLOCK" ? "bg-flag-soft text-flag" : "bg-action-soft text-action")}>
                    {f.severity === "BLOCK" ? <XCircle className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
                    <span>{L(f.title)} <span className="text-xs opacity-70">· {f.legalRef}</span></span>
                  </li>
                ))}
                {dossier.propertyCheck.findings.every((f) => f.severity === "PASS") && <li className="text-clear">No issues on public record.</li>}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Documents shared by buyer ({order.documents.length})</p>
              <ul className="space-y-1 text-xs">
                {order.documents.map((d) => (
                  <li key={d.id} className="flex justify-between gap-2 rounded bg-alabaster px-2 py-1">
                    <span className="truncate">{d.name}</span>
                    <span className="font-mono text-muted-foreground">{d.sha256.slice(0, 8)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2">
                <DocumentUpload order={order} uploadedBy="ADVOCATE" onUploaded={onChange} defaultKind="PROPERTY_DOCUMENT" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span>{t("partner.checklist")}</span>
            <span className="num text-sm font-medium text-muted-foreground">{answered}/12</span>
          </CardTitle>
          <Progress value={(answered / 12) * 100} className="mt-2" />
        </CardHeader>
        <CardContent className="space-y-2">
          {CHECKLIST.map((c, i) => {
            const entry = order.checklist[c.id];
            const hint = hints[c.id];
            return (
              <div key={c.id} className={cn("rounded-lg border p-3", entry?.answer === "FAIL" && "border-flag-ring bg-flag-soft/40", entry?.answer === "PASS" && "border-clear-ring")}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-brand-800">
                      {i + 1}. {L(localiseChecklistLabel(c.label, terms))} {c.critical && <Badge variant="outline" className="ml-1 text-[10px]">critical</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">{localiseChecklistText(c.guidance, terms)}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground/80">{c.sources.map((src) => localiseChecklistText(src, terms)).join(" · ")}</p>
                    {hint && (
                      <p className={cn("mt-1 flex items-start gap-1 text-xs", hint.tone === "warn" ? "text-action" : "text-clear")}>
                        <Info className="mt-0.5 size-3 shrink-0" /> {hint.text}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1" role="radiogroup" aria-label={c.label.en}>
                    {(["PASS", "FAIL", "NA"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        role="radio"
                        aria-checked={entry?.answer === a}
                        disabled={locked || saving === c.id}
                        onClick={() => save(c.id, entry?.answer === a ? null : a, notes[c.id])}
                        className={cn(
                          "flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition disabled:opacity-60",
                          entry?.answer === a
                            ? a === "PASS" ? "border-clear bg-clear text-white" : a === "FAIL" ? "border-flag bg-flag text-white" : "border-slate-500 bg-slate-500 text-white"
                            : "bg-card hover:bg-secondary",
                        )}
                      >
                        {a === "PASS" ? <CheckCircle2 className="size-3.5" /> : a === "FAIL" ? <XCircle className="size-3.5" /> : <MinusCircle className="size-3.5" />}
                        {a === "NA" ? "N/A" : a === "PASS" ? "Pass" : "Fail"}
                      </button>
                    ))}
                    {saving === c.id && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                  </div>
                </div>
                <Textarea
                  value={notes[c.id]}
                  disabled={locked}
                  onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))}
                  onBlur={() => {
                    if ((entry?.note ?? "") !== notes[c.id]) void save(c.id, entry?.answer ?? null, notes[c.id]);
                  }}
                  placeholder="Observation / document reference…"
                  className="mt-2 min-h-[38px] text-xs"
                  rows={1}
                />
              </div>
            );
          })}
          {error && <p className="rounded-md bg-flag-soft p-2 text-sm text-flag">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileSignature className="size-5" /> {t("partner.issue")}</CardTitle>
          <CardDescription>The certificate is sealed with a SHA-256 digest over the checklist and your opinion; any later edit invalidates it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {order.certificate ? (
            <CertificateView orderId={order.id} certificate={order.certificate} />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                Verdict from checklist: <VerdictBadge verdict={verdict} />
              </div>
              <Textarea value={opinion} onChange={(e) => setOpinion(e.target.value)} rows={5} placeholder="Reasoned title opinion…" className="font-display" />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={draftOpinion} disabled={!dossier}>
                  <PenLine /> Insert draft opinion
                </Button>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" disabled={answered < 12 || opinion.trim().length < 20}>
                      <FileSignature /> {t("partner.issue")}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Sign Title Certificate</DialogTitle>
                      <DialogDescription>
                        Verdict: {verdict.replace("_", " ")}. You are issuing this opinion in your own professional name as an empanelled advocate.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-start gap-2 rounded-md bg-secondary/60 p-3 text-sm">
                      <Checkbox id="attest" checked={attest} onCheckedChange={(v) => setAttest(v === true)} className="mt-0.5" />
                      <label htmlFor="attest" className="cursor-pointer">
                        I, {order.assignedAdvocate?.name} ({order.assignedAdvocate?.enrolmentNo}), have personally examined the documents and searches and confirm this
                        opinion is true to the best of my knowledge.
                      </label>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                      <DialogClose asChild>
                        <Button onClick={issue} disabled={!attest || issuing}>
                          {issuing && <Loader2 className="animate-spin" />} eSign & issue
                        </Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
              {answered < 12 && <p className="text-xs text-muted-foreground">Complete all 12 checks to enable signing.</p>}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md bg-alabaster px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</p>
      <p className="num font-medium capitalize text-brand-800">{v}</p>
    </div>
  );
}
