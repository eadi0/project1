/**
 * Indicative transfer-cost table for States / UTs without a full ZameenCheck
 * rule pack (everything except Maharashtra and Karnataka). Rates are the
 * commonly published headline rates for a freehold sale deed; slabs, local
 * surcharges and recent notifications are NOT modelled. Every output built
 * from this table is labelled "indicative" in the UI.
 */
import type { CostBreakdown, CostInput, CostLine } from "@/lib/rule-engine/cost";
import { TDS_194IA } from "@/lib/rule-engine/cost";

export interface IndicativeRate {
  /** Stamp duty % for a male buyer (includes transfer duty where it is levied with it). */
  stamp: number;
  /** Percentage points off for a woman buyer (and half of it for joint M+F). */
  womenPp?: number;
  /** Registration fee %. */
  reg: number;
  /** Registration fee cap in ₹, if any. */
  regCap?: number;
  /** Local body / metro / infrastructure cess as % of value. */
  cessPct?: number;
  cessLabel?: string;
  /** Registration fee waived for women buyers. */
  womenRegExempt?: boolean;
  /** Typical NA / land-use conversion charge, % of government value. */
  naPct: number;
}

const DEFAULT: IndicativeRate = { stamp: 6, reg: 1, naPct: 2 };

/** Keyed by LGD state code. */
export const INDICATIVE_RATES: Record<number, IndicativeRate> = {
  9: { stamp: 7, womenPp: 1, reg: 1, naPct: 2, cessLabel: "UP" }, // Uttar Pradesh
  7: { stamp: 6, womenPp: 2, reg: 1, naPct: 0 }, // Delhi (no NA regime; change of land use via DDA)
  6: { stamp: 7, womenPp: 2, reg: 1, regCap: 50_000, naPct: 2.5 }, // Haryana (CLU)
  33: { stamp: 7, reg: 2, naPct: 1.5 }, // Tamil Nadu
  28: { stamp: 6.5, reg: 1, naPct: 3 }, // Andhra Pradesh (incl. 1.5% transfer duty)
  36: { stamp: 5.5, reg: 0.5, naPct: 3 }, // Telangana (incl. 1.5% transfer duty; NALA 3%)
  24: { stamp: 4.9, reg: 1, womenRegExempt: true, naPct: 2 }, // Gujarat
  8: { stamp: 5, womenPp: 1, reg: 1, cessPct: 1.5, cessLabel: "Surcharge (cow & infrastructure)", naPct: 2 }, // Rajasthan
  32: { stamp: 8, reg: 2, naPct: 1 }, // Kerala
  19: { stamp: 6, reg: 1, naPct: 1.5 }, // West Bengal
  23: { stamp: 7.5, reg: 3, naPct: 2 }, // Madhya Pradesh (incl. local surcharges)
  10: { stamp: 6, womenPp: 0.3, reg: 2, naPct: 2 }, // Bihar
  3: { stamp: 7, womenPp: 2, reg: 1, regCap: 200_000, naPct: 2.5 }, // Punjab
  2: { stamp: 6, womenPp: 2, reg: 2, regCap: 25_000, naPct: 1 }, // Himachal Pradesh
  5: { stamp: 5, womenPp: 1.25, reg: 2, regCap: 25_000, naPct: 1 }, // Uttarakhand
  21: { stamp: 5, womenPp: 1, reg: 2, naPct: 2 }, // Odisha
  22: { stamp: 5, womenPp: 1, reg: 4, naPct: 2 }, // Chhattisgarh
  20: { stamp: 4, reg: 3, naPct: 2 }, // Jharkhand
  30: { stamp: 5, reg: 3, naPct: 2 }, // Goa
  18: { stamp: 6, reg: 1, naPct: 1 }, // Assam
  1: { stamp: 7, womenPp: 7, reg: 1.2, naPct: 1 }, // Jammu & Kashmir (women exempt)
  4: { stamp: 6, womenPp: 2, reg: 1, naPct: 2 }, // Chandigarh
  34: { stamp: 7, reg: 1, naPct: 1 }, // Puducherry
};

export const indicativeRateFor = (lgdStateCode: number): IndicativeRate => INDICATIVE_RATES[lgdStateCode] ?? DEFAULT;
export const hasIndicativeRow = (lgdStateCode: number) => lgdStateCode in INDICATIVE_RATES;

/** Typical NA conversion charge for the two rule-pack states (outside the pack). */
export const PACK_NA_PCT: Record<string, number> = { MH: 0.5, KA: 2 };

const r = (n: number) => Math.round(n);
const L = (en: string) => ({ en, mr: en, hi: en });

export interface IndicativeInput extends Omit<CostInput, "stateCode" | "zoneId"> {
  lgdStateCode: number;
  stateName: string;
}

/** CostBreakdown-shaped estimate so the calculator can render one view for both modes. */
export function estimateIndicative(input: IndicativeInput): CostBreakdown {
  const rate = indicativeRateFor(input.lgdStateCode);
  const dutiable = Math.max(input.dealPrice, input.circleValue);
  const basis: CostBreakdown["valueBasis"] = input.circleValue > input.dealPrice ? "CIRCLE_RATE" : "DEAL_PRICE";
  const rebate = input.buyerGender === "FEMALE" ? rate.womenPp ?? 0 : input.buyerGender === "JOINT" ? (rate.womenPp ?? 0) / 2 : 0;
  const stampPct = Math.max(0, rate.stamp - rebate);
  const lines: CostLine[] = [];
  lines.push({ id: "stamp", label: L("Stamp duty"), amount: r((dutiable * stampPct) / 100), kind: "GOVT", basis: `${stampPct}% of ${basis === "CIRCLE_RATE" ? "government value" : "deal price"}` });
  if (rate.cessPct) lines.push({ id: "cess", label: L(rate.cessLabel ?? "Local cess"), amount: r((dutiable * rate.cessPct) / 100), kind: "GOVT", basis: `${rate.cessPct}% (indicative)` });
  const regExempt = rate.womenRegExempt && input.buyerGender === "FEMALE";
  const regRaw = (dutiable * rate.reg) / 100;
  const reg = regExempt ? 0 : rate.regCap ? Math.min(regRaw, rate.regCap) : regRaw;
  lines.push({ id: "reg", label: L("Registration fee"), amount: r(reg), kind: "GOVT", basis: regExempt ? "Waived for women buyers" : `${rate.reg}%${rate.regCap ? `, capped at ₹${rate.regCap.toLocaleString("en-IN")}` : ""}` });
  lines.push({ id: "docs", label: L("Document handling & scanning"), amount: 1_500, kind: "GOVT", basis: "Typical SRO counter charges" });
  lines.push({ id: "mutation", label: L("Mutation fee"), amount: 500, kind: "GOVT", basis: "Typical tehsil / revenue office fee" });
  if (input.includeTitleReport) lines.push({ id: "title", label: L("30-Year Title Report"), amount: 7_999, kind: "PROFESSIONAL", basis: "ZameenCheck fixed fee" });
  if (input.includeSurvey) lines.push({ id: "survey", label: L("Ground survey (licensed surveyor)"), amount: 3_499, kind: "PROFESSIONAL", basis: "ZameenCheck fixed fee" });
  if (input.advocateDraftingFee > 0) lines.push({ id: "drafting", label: L("Advocate drafting & SRO attendance"), amount: r(input.advocateDraftingFee), kind: "PROFESSIONAL", basis: "As entered" });

  const govtTotal = lines.filter((l) => l.kind === "GOVT").reduce((s, l) => s + l.amount, 0);
  const professionalTotal = lines.filter((l) => l.kind === "PROFESSIONAL").reduce((s, l) => s + l.amount, 0);
  const total = input.dealPrice + govtTotal + professionalTotal;
  const tdsBase = Math.max(input.dealPrice, input.circleValue);
  let tds: CostBreakdown["tds"];
  if (input.sellerIsNRI)
    tds = { applicable: true, section: "195", ratePct: 0, base: input.dealPrice, amount: 0, reason: "Seller is an NRI: Section 194-IA does not apply. TDS is deducted under Section 195 at the capital-gains rate plus surcharge & cess — you need a TAN and a CA's computation." };
  else if (tdsBase >= TDS_194IA.threshold)
    tds = { applicable: true, section: "194-IA", ratePct: 1, base: tdsBase, amount: r(tdsBase / 100), reason: "Consideration or stamp-duty value is ₹50 lakh or more: withhold 1% and file Form 26QB within 30 days of the month-end." };
  else tds = { applicable: false, section: null, ratePct: 0, base: tdsBase, amount: 0, reason: "Both consideration and stamp-duty value are below ₹50 lakh, so no TDS under Section 194-IA." };

  return {
    input: { ...input, stateCode: "XX", zoneId: "INDICATIVE" } as CostInput,
    stateCode: String(input.lgdStateCode),
    zoneName: L(`${input.stateName} (statewide, indicative)`),
    rulePackVersion: "indicative",
    dutiableValue: dutiable,
    valueBasis: basis,
    baseStampDutyRatePct: rate.stamp,
    appliedStampDutyRatePct: stampPct,
    genderRebatePct: rebate,
    genderNote: L(rebate ? `${rebate} percentage-point concession applied` : "No gender concession"),
    lines,
    govtTotal,
    professionalTotal,
    totalLandedCost: total,
    overheadPct: input.dealPrice ? ((total - input.dealPrice) / input.dealPrice) * 100 : 0,
    tds,
    sellerNetPayout: input.dealPrice - tds.amount,
    notes: [L(`${input.stateName} has no full ZameenCheck rule pack yet. Figures use headline statewide rates; slab rates, municipal surcharges and recent notifications can change the final amount.`)],
    disclaimers: [L("Indicative estimate only. Confirm the stamp duty and registration fee on the state's IGR / e-stamping portal or with the Sub-Registrar before you pay.")],
  };
}

/** Extra NA / land-use conversion line, appended client-side to either mode. */
export function naConversionLine(governmentValue: number, pct: number): CostLine {
  return { id: "na-conversion", label: L("NA / land-use conversion charges"), amount: r((governmentValue * pct) / 100), kind: "GOVT", basis: `${pct}% of government value (indicative)` };
}
