"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Calculator, Info, Landmark, Loader2, MapPin, Receipt, Scale, Sparkles, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Term } from "@/components/glossary/term";
import { api } from "@/lib/api/client";
import type { CostBreakdown, CostInput } from "@/lib/rule-engine/cost";
import type { RulePackSummary, UpcomingState } from "@/lib/rule-packs/registry";
import { useI18n } from "@/lib/i18n/context";
import { useSelectedParcel, parcelPlace } from "@/lib/parcel/context";
import { useStateRulesFile } from "@/lib/state-rules/client";
import { RULE_PACK_STATE } from "@/lib/locations";
import { estimateIndicative, indicativeRateFor, naConversionLine, PACK_NA_PCT } from "@/lib/landed-cost/indicative";
import { cn, formatINR, formatINRCompact } from "@/lib/utils";

export interface CalculatorPrefill {
  recordId?: string;
  plotLabel?: string;
  stateCode: string;
  zoneId: string;
  dealPrice: number;
  circleValue: number;
  landType: CostInput["landType"];
}

type Form = Omit<CostInput, "dealPrice" | "circleValue" | "advocateDraftingFee"> & { dealPrice: string; circleValue: string; advocateDraftingFee: string };

const PACK_LGD: Record<string, number> = { MH: 27, KA: 29 };

export function CostCalculator({ packs, prefill }: { packs: RulePackSummary[]; upcoming: UpcomingState[]; prefill: CalculatorPrefill }) {
  const { t, L } = useI18n();
  const router = useRouter();
  const { parcel, ready } = useSelectedParcel();
  const statesFile = useStateRulesFile();
  // LGD state the estimate is for: the opened record, else the active plot, else the prefill's pack state.
  const [lgdState, setLgdState] = React.useState<number>(PACK_LGD[prefill.stateCode] ?? 27);
  const [fromContext, setFromContext] = React.useState(false);
  const packCode = RULE_PACK_STATE[lgdState] ?? null;
  const [na, setNa] = React.useState({ on: prefill.landType === "AGRICULTURAL", pct: "" });
  const [form, setForm] = React.useState<Form>({
    stateCode: prefill.stateCode,
    zoneId: prefill.zoneId,
    dealPrice: String(prefill.dealPrice),
    circleValue: String(prefill.circleValue),
    buyerGender: "MALE",
    landType: prefill.landType,
    sellerIsNRI: false,
    includeTitleReport: true,
    includeSurvey: true,
    advocateDraftingFee: "15000",
  });
  const [rr, setRr] = React.useState({ rate: "", area: "" });
  const [result, setResult] = React.useState<CostBreakdown | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const pack = packs.find((p) => p.stateCode === form.stateCode) ?? packs[0];
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const stateName = statesFile?.states.find((x) => x.stateCode === lgdState)?.stateName ?? (packCode ? L(pack.stateName) : "");
  const naPct = na.pct !== "" ? Math.max(0, Number(na.pct) || 0) : packCode ? PACK_NA_PCT[packCode] ?? 1 : indicativeRateFor(lgdState).naPct;

  const chooseState = React.useCallback(
    (code: number) => {
      setLgdState(code);
      setNa((n) => ({ ...n, pct: "" }));
      const pc = RULE_PACK_STATE[code];
      const p = pc ? packs.find((x) => x.stateCode === pc) : undefined;
      if (p) setForm((f) => (f.stateCode === p.stateCode ? f : { ...f, stateCode: p.stateCode, zoneId: p.zones[0].id }));
    },
    [packs],
  );

  // Seamless journey: with no ?record, follow the active plot (its record when it has one, else its state).
  React.useEffect(() => {
    if (!ready || prefill.recordId || !parcel) return;
    if (parcel.recordId) {
      router.replace(`/calculator?record=${encodeURIComponent(parcel.recordId)}`);
      return;
    }
    chooseState(parcel.stateCode);
    setFromContext(true);
  }, [ready, parcel, prefill.recordId, router, chooseState]);

  React.useEffect(() => {
    const deal = Number(form.dealPrice);
    const circle = Number(form.circleValue || 0);
    if (!(deal > 0) || circle < 0) {
      setError(t("calc.enterPrice"));
      setResult(null);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const body: CostInput = {
          ...form,
          dealPrice: deal,
          circleValue: circle,
          advocateDraftingFee: Math.max(0, Number(form.advocateDraftingFee) || 0),
        };
        const base = packCode
          ? await api<CostBreakdown>("/api/calculate-cost", { body, signal: ctrl.signal })
          : estimateIndicative({ ...body, lgdStateCode: lgdState, stateName: stateName || "This state" });
        setResult(withNa(base, na.on ? naPct : 0));
        setError(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [form, packCode, lgdState, stateName, na.on, naPct]);

  const applyRr = (rate: string, area: string) => {
    setRr({ rate, area });
    const v = Number(rate) * Number(area);
    if (v > 0) set("circleValue", String(Math.round(v)));
  };

  const dealNum = Number(form.dealPrice) || 0;
  const total = result?.totalLandedCost ?? 0;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-500">
            <Calculator className="size-4" /> {t("nav.calculator")}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-brand-700 sm:text-4xl">{t("calc.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("calc.subtitle")}</p>
        </div>
        {prefill.plotLabel ? (
          <Badge variant="secondary" className="self-start px-3 py-1 sm:self-auto">
            <MapPin className="mr-1 size-3.5" /> {t("calc.prefilled")} <Link className="ml-1 underline" href={`/report/quick?id=${prefill.recordId}`}>{prefill.plotLabel}</Link>
          </Badge>
        ) : fromContext && parcel ? (
          <Badge variant="secondary" className="self-start px-3 py-1 sm:self-auto">
            <MapPin className="mr-1 size-3.5" /> {t("calc.prefilled")} {parcelPlace(parcel, "short")}
          </Badge>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card className="h-fit lg:sticky lg:top-28">
          <CardContent className="space-y-4 p-5 pt-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
              <Field label={t("calc.state")}>
                <NativeSelect value={String(lgdState)} onChange={(e) => chooseState(Number(e.target.value))} aria-label={t("calc.state")}>
                  <optgroup label={t("calc.fullPack")}>
                    {packs.map((p) => <option key={p.stateCode} value={PACK_LGD[p.stateCode]}>{L(p.stateName)}</option>)}
                  </optgroup>
                  {statesFile && (
                    <optgroup label={t("calc.indicativeGroup")}>
                      {statesFile.states
                        .filter((x) => !RULE_PACK_STATE[x.stateCode])
                        .slice()
                        .sort((a, b) => a.stateName.localeCompare(b.stateName))
                        .map((x) => <option key={x.stateCode} value={x.stateCode}>{x.stateName}</option>)}
                    </optgroup>
                  )}
                </NativeSelect>
              </Field>
              <Field label={t("calc.gender")}>
                <Segmented
                  value={form.buyerGender}
                  onChange={(v) => set("buyerGender", v)}
                  options={[{ v: "MALE", l: t("calc.male") }, { v: "FEMALE", l: t("calc.female") }, { v: "JOINT", l: t("calc.joint") }]}
                />
              </Field>
            </div>
            {packCode ? (
              <Field label={t("calc.zone")}>
                <NativeSelect value={form.zoneId} onChange={(e) => set("zoneId", e.target.value)}>
                  {pack.zones.map((z) => <option key={z.id} value={z.id}>{L(z.name)}</option>)}
                </NativeSelect>
              </Field>
            ) : (
              <p className="flex gap-2 rounded-md border border-action-ring bg-action-soft p-2.5 text-xs leading-relaxed text-action">
                <Sparkles className="mt-0.5 size-3.5 shrink-0" /> {t("calc.indicativeNote").replace("{state}", stateName || "—")}
              </p>
            )}
            <Field label={t("calc.landType")}>
              <Segmented value={form.landType} onChange={(v) => set("landType", v)} options={[{ v: "NON_AGRICULTURAL", l: t("calc.nonAgri") }, { v: "AGRICULTURAL", l: t("calc.agri") }]} />
            </Field>
            <Field label={t("calc.dealPrice")} hint={dealNum > 0 ? formatINRCompact(dealNum) : undefined}>
              <Input type="number" inputMode="numeric" min={0} value={form.dealPrice} onChange={(e) => set("dealPrice", e.target.value)} className="num" />
            </Field>
            <Field label={(packCode ? L(pack.terminology.circleRate) : t("calc.circleValue").replace(/ \(₹\)$/, "")) + " (₹)"} hint={Number(form.circleValue) > 0 ? formatINRCompact(Number(form.circleValue)) : undefined}>
              <Input type="number" inputMode="numeric" min={0} value={form.circleValue} onChange={(e) => set("circleValue", e.target.value)} className="num" />
              <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md bg-secondary/60 p-2 text-xs">
                <Input aria-label="Rate per sq. ft." placeholder="₹ / sq.ft" type="number" min={0} value={rr.rate} onChange={(e) => applyRr(e.target.value, rr.area)} className="num h-8 bg-card text-xs" />
                <span className="text-muted-foreground">×</span>
                <Input aria-label="Area in sq. ft." placeholder="area sq.ft" type="number" min={0} value={rr.area} onChange={(e) => applyRr(rr.rate, e.target.value)} className="num h-8 bg-card text-xs" />
                <p className="col-span-3 text-muted-foreground">
                  Optional: compute from the <Term id="ready-reckoner">rate</Term> × area.
                </p>
              </div>
            </Field>
            <div className="space-y-2.5 rounded-lg border p-3">
              <Check id="nri" checked={form.sellerIsNRI} onChange={(v) => set("sellerIsNRI", v)} label={t("calc.sellerNri")} />
              <Check id="title" checked={form.includeTitleReport} onChange={(v) => set("includeTitleReport", v)} label={`${t("calc.includeTitle")} (₹7,999)`} />
              <Check id="survey" checked={form.includeSurvey} onChange={(v) => set("includeSurvey", v)} label={`${t("calc.includeSurvey")} (₹3,499)`} />
              <div className="flex items-center gap-2.5">
                <Checkbox id="na" checked={na.on} onCheckedChange={(v) => setNa((n) => ({ ...n, on: v === true }))} />
                <Label htmlFor="na" className="flex-1 cursor-pointer font-normal">
                  <Term id="na-conversion">{t("calc.naConversion")}</Term>
                </Label>
                <div className="flex items-center gap-1">
                  <Input
                    aria-label={t("calc.naRate")}
                    type="number"
                    min={0}
                    step={0.1}
                    disabled={!na.on}
                    value={na.pct === "" ? String(naPct) : na.pct}
                    onChange={(e) => setNa((n) => ({ ...n, pct: e.target.value }))}
                    className="num h-8 w-16 text-right text-xs"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
            </div>
            <Field label={t("calc.drafting")}>
              <Input type="number" min={0} value={form.advocateDraftingFee} onChange={(e) => set("advocateDraftingFee", e.target.value)} className="num" />
            </Field>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {error && <p className="rounded-md bg-action-soft p-3 text-sm text-action">{error}</p>}
          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: loading ? 0.6 : 1 }} className="space-y-6">
              <Card className="overflow-hidden">
                <div className="bg-brand-700 p-6 text-white">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm text-brand-100">{t("calc.total")}</p>
                      <p className="num mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{formatINR(result.totalLandedCost)}</p>
                      <p className="mt-1 text-sm text-brand-200">
                        +{formatINR(result.govtTotal + result.professionalTotal)} ({result.overheadPct.toFixed(2)}%) {t("calc.overhead")}
                      </p>
                    </div>
                    {loading && <Loader2 className="size-5 animate-spin text-brand-200" />}
                  </div>
                  <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-brand-800" aria-hidden>
                    <motion.div layout className="bg-brand-200" style={{ width: `${pct(dealNum)}%` }} />
                    <motion.div layout className="bg-amber-300" style={{ width: `${pct(result.govtTotal)}%` }} />
                    <motion.div layout className="bg-emerald-400" style={{ width: `${pct(result.professionalTotal)}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-100">
                    <Legend className="bg-brand-200" label={`${t("calc.dealShort")} ${formatINRCompact(dealNum)}`} />
                    <Legend className="bg-amber-300" label={`${t("calc.govt")} ${formatINRCompact(result.govtTotal)}`} />
                    <Legend className="bg-emerald-400" label={`${t("calc.professional")} ${formatINRCompact(result.professionalTotal)}`} />
                  </div>
                </div>
                <CardContent className="grid gap-3 p-5 pt-5 sm:grid-cols-2 xl:grid-cols-4">
                  <Tile icon={Landmark} label={t("calc.dutiable")} value={formatINRCompact(result.dutiableValue)} sub={t(`calc.basis.${result.valueBasis}`)} warn={result.valueBasis === "CIRCLE_RATE"} />
                  <Tile icon={Scale} label={t("calc.stampRate")} value={`${result.appliedStampDutyRatePct}%`} sub={result.genderRebatePct ? `−${result.genderRebatePct}% ${t("calc.womenConcession")}` : `${L(result.zoneName).split(" (")[0]}`} />
                  <Tile icon={Receipt} label={t("calc.tds")} value={result.tds.section === "195" ? "Sec. 195" : formatINR(result.tds.amount)} sub={result.tds.section ? `Section ${result.tds.section}` : t("calc.na")} />
                  <Tile icon={Wallet} label={t("calc.sellerNet")} value={formatINRCompact(result.sellerNetPayout)} sub={t("calc.afterTds")} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("calc.breakdown")}</CardTitle>
                  <CardDescription>
                    {packCode ? `${L(pack.stateName)} rule pack v${result.rulePackVersion} · ${L(result.zoneName)}` : `${L(result.zoneName)} · ${t("calc.indicativeBadge")}`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="pb-2 font-medium">{t("calc.col.item")}</th>
                        <th className="pb-2 font-medium">{t("calc.col.basis")}</th>
                        <th className="pb-2 text-right font-medium">{t("calc.col.amount")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="py-2.5 font-medium text-brand-800">{t("calc.dealPrice").replace(/ \(₹\)$/, "")}</td>
                        <td className="py-2.5 text-muted-foreground">{t("calc.consideration")}</td>
                        <td className="num py-2.5 text-right font-medium">{formatINR(dealNum)}</td>
                      </tr>
                      {(["GOVT", "PROFESSIONAL"] as const).map((kind) => (
                        <React.Fragment key={kind}>
                          <tr>
                            <td colSpan={3} className="pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-brand-500">
                              {kind === "GOVT" ? t("calc.govt") : t("calc.professional")}
                            </td>
                          </tr>
                          {result.lines.filter((l) => l.kind === kind).map((l) => (
                            <tr key={l.id} className="border-b border-dashed">
                              <td className="py-2 text-brand-800">{L(l.label)}</td>
                              <td className="py-2 text-xs text-muted-foreground">{l.basis}</td>
                              <td className="num py-2 text-right">{formatINR(l.amount)}</td>
                            </tr>
                          ))}
                        </React.Fragment>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-brand-700">
                        <td className="pt-3 font-semibold text-brand-700" colSpan={2}>{t("calc.total")}</td>
                        <td className="num pt-3 text-right text-lg font-bold text-brand-700">{formatINR(result.totalLandedCost)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </CardContent>
              </Card>

              <Card className={cn(result.tds.applicable ? "border-action-ring" : "border-clear-ring")}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Receipt className="size-5" /> <Term id="tds-194ia">TDS — Section 194-IA</Term>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {result.tds.applicable && result.tds.section === "194-IA" && (
                    <p className="num text-2xl font-semibold text-action">
                      {formatINR(result.tds.amount)} <span className="text-sm font-normal text-muted-foreground">= 1% of {formatINR(result.tds.base)}</span>
                    </p>
                  )}
                  <p className="leading-relaxed text-foreground/80">{result.tds.reason}</p>
                  <p className="text-xs text-muted-foreground">TDS is not an extra cost: it is withheld from the seller&apos;s payment, so it is excluded from the landed-cost total above.</p>
                </CardContent>
              </Card>

              {(result.notes.length > 0 || result.disclaimers.length > 0) && (
                <div className="space-y-2">
                  {result.notes.map((n, i) => (
                    <p key={i} className="flex gap-2 rounded-lg border bg-card p-3 text-sm text-foreground/80">
                      <Info className="mt-0.5 size-4 shrink-0 text-brand-500" /> {L(n)}
                    </p>
                  ))}
                  {result.disclaimers.map((d, i) => (
                    <p key={`d${i}`} className="px-1 text-xs text-muted-foreground">{L(d)}</p>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
        {hint && <span className="num text-xs font-medium text-brand-600">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; l: string }[] }) {
  return (
    <div role="radiogroup" className="flex rounded-md border bg-secondary/60 p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn("flex-1 rounded px-2 py-1.5 text-xs font-medium transition", value === o.v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-brand-700")}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

function Check({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="cursor-pointer font-normal">{label}</Label>
    </div>
  );
}

function Tile({ icon: Icon, label, value, sub, warn }: { icon: typeof Landmark; label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className={cn("rounded-lg border p-3", warn ? "border-action-ring bg-action-soft" : "bg-alabaster")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className="num mt-1 text-lg font-semibold text-brand-700">{value}</p>
      <p className={cn("text-xs", warn ? "text-action" : "text-muted-foreground")}>{sub}</p>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("inline-block size-2.5 rounded-sm", className)} /> {label}
    </span>
  );
}

/** Append the NA / land-use conversion line and recompute the totals. */
function withNa(base: CostBreakdown, pct: number): CostBreakdown {
  if (!(pct > 0)) return base;
  const line = naConversionLine(base.dutiableValue, pct);
  const lines = [...base.lines.filter((l) => l.id !== line.id), line];
  const govtTotal = base.govtTotal + line.amount;
  const totalLandedCost = base.totalLandedCost + line.amount;
  const deal = base.input.dealPrice;
  return { ...base, lines, govtTotal, totalLandedCost, overheadPct: deal ? ((totalLandedCost - deal) / deal) * 100 : 0 };
}
