"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { BadgeCheck, CheckCircle2, FileUp, Gavel, Handshake, Ruler, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { useStateRulesFile } from "@/lib/state-rules/client";
import { useSelectedParcel } from "@/lib/parcel/context";
import { cn } from "@/lib/utils";

export type PartnerRole = "ADVOCATE" | "SURVEYOR" | "CHANNEL";

const ROLE_META: Record<PartnerRole, { icon: typeof Gavel; credential: DictKey; credentialHint: string }> = {
  ADVOCATE: { icon: Gavel, credential: "po.cred.ADVOCATE", credentialHint: "MAH/1234/2015" },
  SURVEYOR: { icon: Ruler, credential: "po.cred.SURVEYOR", credentialHint: "LS/PUNE/0457" },
  CHANNEL: { icon: Handshake, credential: "po.cred.CHANNEL", credentialHint: "27ABCDE1234F1Z5" },
};

const STEPS: DictKey[] = ["po.step1", "po.step2", "po.step3", "po.step4"];

/** "Join the network": application form + the verification path for each partner type. */
export function PartnerOnboarding({ role }: { role: PartnerRole }) {
  const { t } = useI18n();
  const file = useStateRulesFile();
  const { parcel } = useSelectedParcel();
  const [form, setForm] = React.useState({ name: "", credential: "", state: "", districts: "", phone: "", conflict: false, doc: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [ref, setRef] = React.useState<string | null>(null);
  const meta = ROLE_META[role];
  const Icon = meta.icon;
  React.useEffect(() => {
    setRef(null);
    setError(null);
  }, [role]);
  React.useEffect(() => {
    if (parcel && !form.state) setForm((f) => ({ ...f, state: String(parcel.stateCode) }));
  }, [parcel, form.state]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = !form.name.trim() || !form.credential.trim() || !form.state || !/^\+?\d[\d\s-]{8,}$/.test(form.phone.trim());
    if (missing) return setError(t("po.errFields"));
    if (!form.conflict) return setError(t("po.errConflict"));
    setError(null);
    setRef(`APP-${role.slice(0, 3)}-${Date.now().toString(36).toUpperCase().slice(-6)}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Icon className="size-5 text-brand-600" /> {t(`po.apply.${role}` as DictKey)}
          </CardTitle>
          <CardDescription>{t(`po.applyBlurb.${role}` as DictKey)}</CardDescription>
        </CardHeader>
        <CardContent>
          {ref ? (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="rounded-xl border border-clear-ring bg-clear-soft p-5 text-center">
              <BadgeCheck className="mx-auto size-10 text-clear" />
              <p className="mt-2 text-lg font-bold text-brand-900">{t("po.received")}</p>
              <p className="mt-1 text-sm text-foreground/80">{t("po.receivedBlurb")}</p>
              <p className="num mt-3 inline-block rounded-md bg-white px-3 py-1 font-semibold text-brand-800 ring-1 ring-brand-200">{ref}</p>
              <p className="mt-3 text-xs text-muted-foreground">{t("po.demoNote")}</p>
            </motion.div>
          ) : (
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
              <Field id="po-name" label={t("po.name")}>
                <Input id="po-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
              </Field>
              <Field id="po-cred" label={t(meta.credential)}>
                <Input id="po-cred" value={form.credential} onChange={(e) => setForm({ ...form, credential: e.target.value.toUpperCase() })} placeholder={meta.credentialHint} className="num" />
              </Field>
              <Field id="po-state" label={t("po.state")}>
                <NativeSelect id="po-state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                  <option value="">{t("po.choose")}</option>
                  {file?.states
                    .slice()
                    .sort((a, b) => a.stateName.localeCompare(b.stateName))
                    .map((s) => (
                      <option key={s.stateCode} value={s.stateCode}>{s.stateName}</option>
                    ))}
                </NativeSelect>
              </Field>
              <Field id="po-districts" label={t("po.districts")}>
                <Input id="po-districts" value={form.districts} onChange={(e) => setForm({ ...form, districts: e.target.value })} placeholder="Pune, Satara" />
              </Field>
              <Field id="po-phone" label={t("po.phone")}>
                <Input id="po-phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98xxx xxxxx" autoComplete="tel" />
              </Field>
              <Field id="po-doc" label={t("po.doc")}>
                <label htmlFor="po-doc" className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 text-sm text-muted-foreground hover:border-brand-400">
                  <FileUp className="size-4 shrink-0" /> <span className="truncate">{form.doc || t("po.docHint")}</span>
                </label>
                <input id="po-doc" type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => setForm({ ...form, doc: e.target.files?.[0]?.name ?? "" })} />
              </Field>
              <div className="flex items-start gap-2.5 rounded-lg border bg-slate-50/60 p-3 sm:col-span-2">
                <Checkbox id="po-conflict" checked={form.conflict} onCheckedChange={(v) => setForm({ ...form, conflict: v === true })} className="mt-0.5" />
                <Label htmlFor="po-conflict" className="cursor-pointer text-[13px] font-normal leading-snug">
                  {t(`po.conflict.${role}` as DictKey)}
                </Label>
              </div>
              {error && <p className="rounded-md bg-flag-soft px-3 py-2 text-sm text-flag sm:col-span-2" role="alert">{error}</p>}
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                <Send /> {t("po.submit")}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("po.pathTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="relative space-y-4 border-l-2 border-brand-100 pl-5">
            {STEPS.map((k, i) => (
              <li key={k} className="relative">
                <span className={cn("absolute -left-[1.95rem] flex size-6 items-center justify-center rounded-full text-[11px] font-bold", ref && i === 0 ? "bg-emerald-600 text-white" : "bg-brand-100 text-brand-700")}>
                  {ref && i === 0 ? <CheckCircle2 className="size-3.5" /> : i + 1}
                </span>
                <p className="text-sm font-semibold text-brand-900">{t(k)}</p>
                <p className="text-xs leading-snug text-muted-foreground">{t(`${k}.${role === "CHANNEL" ? "c" : role === "SURVEYOR" ? "s" : "a"}` as DictKey)}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
