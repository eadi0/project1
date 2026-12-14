"use client";

import * as React from "react";
import { Loader2, Ruler, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DocumentUpload } from "@/components/consent/document-upload";
import { api } from "@/lib/api/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import type { Order } from "@/lib/types/domain";
import { formatDateTime, formatNumber } from "@/lib/utils";

export function SurveyorWorkbench({ order, dossier, onChange }: { order: Order; dossier: LookupResponse | null; onChange: (o: Order) => void }) {
  const [form, setForm] = React.useState({
    measuredAreaSqm: String(dossier?.record.mapMatch.mapAreaSqm ?? ""),
    boundaryMatch: dossier?.record.mapMatch.status === "MATCH",
    encroachmentFound: false,
    accessRoad: true,
    remarks: "",
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: { action: "SUBMIT_SURVEY", ...form, measuredAreaSqm: Number(form.measuredAreaSqm) },
      });
      onChange(r.order);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Ruler className="size-5" /> Ground survey report</CardTitle>
        <CardDescription>
          {dossier ? `Record area ${formatNumber(dossier.record.areaSqm, 1)} sq.m · map area ${formatNumber(dossier.record.mapMatch.mapAreaSqm, 1)} sq.m` : "Loading dossier…"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {order.survey ? (
          <div className="rounded-lg border border-clear-ring bg-clear-soft p-4 text-sm">
            <p className="font-semibold text-clear">Report submitted {formatDateTime(order.survey.submittedAt)}</p>
            <p className="mt-1">
              Measured {formatNumber(order.survey.measuredAreaSqm, 1)} sq.m · boundary {order.survey.boundaryMatch ? "matches" : "does NOT match"} · encroachment{" "}
              {order.survey.encroachmentFound ? "found" : "none"} · access road {order.survey.accessRoad ? "yes" : "no"}
            </p>
            <p className="mt-1 text-muted-foreground">{order.survey.remarks}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="m-area" className="text-xs">Measured area (sq.m, DGPS)</Label>
              <Input id="m-area" type="number" step="0.01" min={1} required value={form.measuredAreaSqm} onChange={(e) => setForm({ ...form, measuredAreaSqm: e.target.value })} className="num" />
            </div>
            {([
              ["boundaryMatch", "Boundaries match the record / sketch"],
              ["encroachmentFound", "Encroachment found"],
              ["accessRoad", "Legal access road available"],
            ] as const).map(([k, label]) => (
              <div key={k} className="flex items-center gap-2">
                <Checkbox id={k} checked={form[k]} onCheckedChange={(v) => setForm({ ...form, [k]: v === true })} />
                <Label htmlFor={k} className="cursor-pointer font-normal">{label}</Label>
              </div>
            ))}
            <div className="space-y-1">
              <Label htmlFor="remarks" className="text-xs">Remarks</Label>
              <Textarea id="remarks" required minLength={5} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Stones / bandh observed, neighbour statements, photo references…" />
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Send />} Submit survey report
            </Button>
            {error && <p className="text-sm text-flag">{error}</p>}
          </form>
        )}
        <DocumentUpload order={order} uploadedBy="SURVEYOR" onUploaded={onChange} defaultKind="SURVEY_SKETCH" />
      </CardContent>
    </Card>
  );
}
