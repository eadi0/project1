"use client";

import * as React from "react";
import { Check, CreditCard, FileSignature, Loader2, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { DpdpConsent, consentIsValid, consentPayload, emptyConsent, type ConsentState } from "@/components/consent/dpdp-consent";
import { Term } from "@/components/glossary/term";
import { api } from "@/lib/api/client";
import type { Order, ProductCode } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatINR } from "@/lib/utils";

export interface PlotOption {
  id: string;
  label: string;
  stateCode: string;
}

const PRODUCTS: { code: ProductCode; price: number; icon: typeof Ruler; points: string[] }[] = [
  {
    code: "TITLE_REPORT_30Y",
    price: 7999,
    icon: FileSignature,
    points: ["30-year Sub-Registrar EC / Index-II search", "e-Courts, DRT & revenue-court search", "12-point checklist + red-flag summary", "Digitally signed by an empanelled advocate"],
  },
  {
    code: "GROUND_SURVEY",
    price: 3499,
    icon: Ruler,
    points: ["Licensed surveyor visit with DGPS", "Boundary & area vs. record match", "Encroachment and access-road check", "Geo-tagged photos + sketch"],
  },
];

export function OrderForm({ plots, initialRecordId, onCreated }: { plots: PlotOption[]; initialRecordId?: string; onCreated: (o: Order) => void }) {
  const { t } = useI18n();
  const [recordId, setRecordId] = React.useState(initialRecordId ?? plots[0]?.id ?? "");
  const [products, setProducts] = React.useState<ProductCode[]>(["TITLE_REPORT_30Y", "GROUND_SURVEY"]);
  const [buyer, setBuyer] = React.useState({ name: "", phone: "", email: "" });
  const [consent, setConsent] = React.useState<ConsentState>(emptyConsent);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const total = PRODUCTS.filter((p) => products.includes(p.code)).reduce((s, p) => s + p.price, 0);
  const valid = recordId && products.length > 0 && buyer.name.trim().length >= 2 && /^\+?[0-9\s-]{10,16}$/.test(buyer.phone.trim()) && /\S+@\S+\.\S+/.test(buyer.email) && consentIsValid(consent);

  const toggle = (c: ProductCode) => setProducts((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>("/api/orders", { body: { recordId, products, buyer, consent: consentPayload(consent) } });
      onCreated(r.order);
      setConsent(emptyConsent());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">Plot</Label>
        <NativeSelect value={recordId} onChange={(e) => setRecordId(e.target.value)}>
          {plots.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PRODUCTS.map((p) => {
          const on = products.includes(p.code);
          return (
            <button
              type="button"
              key={p.code}
              onClick={() => toggle(p.code)}
              aria-pressed={on}
              className={cn("relative rounded-xl border-2 bg-card p-4 text-left transition", on ? "border-brand-700 shadow-lift" : "border-border hover:border-brand-300")}
            >
              <span className={cn("absolute right-3 top-3 flex size-5 items-center justify-center rounded-full border-2", on ? "border-brand-700 bg-brand-700 text-white" : "border-border")}>
                {on && <Check className="size-3" strokeWidth={3} />}
              </span>
              <p.icon className="size-6 text-brand-600" />
              <p className="mt-2 pr-6 font-semibold leading-tight text-brand-800">{t(`product.${p.code}`)}</p>
              <p className="num mt-1 text-2xl font-bold text-brand-700">{formatINR(p.price)}</p>
              <ul className="mt-2 space-y-1">
                {p.points.map((pt) => (
                  <li key={pt} className="flex gap-1.5 text-xs text-muted-foreground">
                    <Check className="mt-0.5 size-3 shrink-0 text-clear" /> {pt}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="b-name" className="text-xs">Full name</Label>
          <Input id="b-name" value={buyer.name} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} autoComplete="name" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-phone" className="text-xs">Mobile</Label>
          <Input id="b-phone" value={buyer.phone} onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} placeholder="+91 98xxxxxxxx" autoComplete="tel" inputMode="tel" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-email" className="text-xs">Email</Label>
          <Input id="b-email" type="email" value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} autoComplete="email" required />
        </div>
      </div>

      <DpdpConsent value={consent} onChange={setConsent} />

      <div className="flex flex-col gap-3 rounded-xl bg-brand-700 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-brand-200">Total (incl. GST) · fixed fee, no commission</p>
          <p className="num text-2xl font-bold">{formatINR(total)}</p>
        </div>
        <Button type="submit" variant="secondary" size="lg" disabled={!valid || busy}>
          {busy ? <Loader2 className="animate-spin" /> : <CreditCard />} {t("tracker.pay")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Test-mode payment: no money is charged. Opinions are issued by independent <Term id="empanelled-advocate">empanelled advocates</Term>.
      </p>
      {!consentIsValid(consent) && <p className="text-xs text-action">Tick the three required DPDP consents to continue.</p>}
      {error && <p className="rounded-md bg-flag-soft p-2 text-sm text-flag" role="alert">{error}</p>}
    </form>
  );
}
