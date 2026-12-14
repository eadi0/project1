import { z } from "zod";
import type { Localized } from "@/lib/types/domain";
import type { RulePack } from "./schema";

export const PRICING = {
  TITLE_REPORT_30Y: 7999,
  GROUND_SURVEY: 3499,
} as const;

/** 24/7 Land Watchdog — post-sale monitoring subscription, ₹ per year (incl. GST). */
export const WATCHDOG_ANNUAL_FEE = 1499;

export const TDS_194IA = { ratePct: 1, threshold: 5_000_000 } as const;

export const CostInputSchema = z.object({
  stateCode: z.string().length(2),
  zoneId: z.string().min(1),
  dealPrice: z.number().positive().max(1e11),
  circleValue: z.number().min(0).max(1e11),
  buyerGender: z.enum(["MALE", "FEMALE", "JOINT"]),
  landType: z.enum(["AGRICULTURAL", "NON_AGRICULTURAL"]),
  sellerIsNRI: z.boolean().default(false),
  includeTitleReport: z.boolean().default(true),
  includeSurvey: z.boolean().default(true),
  advocateDraftingFee: z.number().min(0).max(1e7).default(15000),
});
export type CostInput = z.infer<typeof CostInputSchema>;

export type LineKind = "GOVT" | "PROFESSIONAL";

export interface CostLine {
  id: string;
  label: Localized;
  amount: number;
  kind: LineKind;
  basis: string;
}

export interface CostBreakdown {
  input: CostInput;
  stateCode: string;
  zoneName: Localized;
  rulePackVersion: string;
  dutiableValue: number;
  valueBasis: "DEAL_PRICE" | "CIRCLE_RATE";
  baseStampDutyRatePct: number;
  appliedStampDutyRatePct: number;
  genderRebatePct: number;
  genderNote: Localized;
  lines: CostLine[];
  govtTotal: number;
  professionalTotal: number;
  /** Deal price + all government charges + professional fees. */
  totalLandedCost: number;
  /** Extra cost over the seller's asking price, as a % of deal price. */
  overheadPct: number;
  tds: {
    applicable: boolean;
    section: "194-IA" | "195" | null;
    ratePct: number;
    base: number;
    amount: number;
    reason: string;
  };
  sellerNetPayout: number;
  notes: Localized[];
  disclaimers: Localized[];
}

const round = (n: number) => Math.round(n);

export class CostEngineError extends Error {}

export function calculateLandedCost(pack: RulePack, rawInput: CostInput): CostBreakdown {
  const input = CostInputSchema.parse(rawInput);
  const zone = pack.zones.find((z) => z.id === input.zoneId);
  if (!zone) throw new CostEngineError(`Zone ${input.zoneId} is not defined in the ${pack.stateCode} rule pack`);

  // 1. Dutiable value = higher of consideration and circle-rate value.
  const valueBasis = input.circleValue > input.dealPrice ? "CIRCLE_RATE" : "DEAL_PRICE";
  const dutiableValue = Math.max(input.dealPrice, input.circleValue);

  // 2. Stamp duty slab (the slab the full value falls into decides the rate).
  const slab = zone.stampDutySlabs.find((s) => s.upTo === null || dutiableValue <= s.upTo) ?? zone.stampDutySlabs[zone.stampDutySlabs.length - 1];
  const baseRate = slab.ratePct;

  // 3. Gender concession (residential / NA property only).
  const gc = pack.stampDuty.genderConcession;
  let genderRebatePct = 0;
  if (input.landType === "NON_AGRICULTURAL") {
    if (input.buyerGender === "FEMALE") genderRebatePct = gc.femaleSoleRebatePct;
    if (input.buyerGender === "JOINT") genderRebatePct = gc.jointWithFemaleRebatePct;
  }
  const appliedRate = Math.max(0, baseRate - genderRebatePct);
  const stampDuty = round((dutiableValue * appliedRate) / 100);

  const lines: CostLine[] = [
    {
      id: "stamp-duty",
      label: { en: "Stamp Duty", mr: "मुद्रांक शुल्क", hi: "स्टांप शुल्क" },
      amount: stampDuty,
      kind: "GOVT",
      basis: `${appliedRate}% of ₹${dutiableValue.toLocaleString("en-IN")}${genderRebatePct ? ` (base ${baseRate}% − ${genderRebatePct}% women's concession)` : ""}`,
    },
  ];

  // 4. Surcharges / cess.
  for (const s of zone.surcharges) {
    const amount = round(s.basis === "DUTIABLE_VALUE" ? (dutiableValue * s.ratePct) / 100 : (stampDuty * s.ratePct) / 100);
    lines.push({
      id: s.id,
      label: s.label,
      amount,
      kind: "GOVT",
      basis: s.basis === "DUTIABLE_VALUE" ? `${s.ratePct}% of dutiable value` : `${s.ratePct}% of stamp duty`,
    });
  }

  // 5. Registration fee.
  const rf = pack.stampDuty.registrationFee;
  let regFee = (dutiableValue * rf.ratePct) / 100;
  if (rf.cap !== null) regFee = Math.min(regFee, rf.cap);
  regFee = Math.max(regFee, rf.min);
  lines.push({
    id: "registration-fee",
    label: { en: "Registration Fee", mr: "नोंदणी शुल्क", hi: "पंजीकरण शुल्क" },
    amount: round(regFee),
    kind: "GOVT",
    basis: `${rf.ratePct}% of dutiable value${rf.cap ? `, capped at ₹${rf.cap.toLocaleString("en-IN")}` : ""}`,
  });

  lines.push({
    id: "document-handling",
    label: { en: "Document handling / scanning charges", mr: "दस्त हाताळणी / स्कॅनिंग शुल्क", hi: "दस्तावेज़ हैंडलिंग / स्कैनिंग शुल्क" },
    amount: pack.stampDuty.documentHandlingCharges,
    kind: "GOVT",
    basis: "Flat (SRO)",
  });
  lines.push({
    id: "mutation-fee",
    label: { en: `Post-sale mutation (${pack.terminology.mutation.en.split(" ")[0]}) fee`, mr: "खरेदीनंतर फेरफार शुल्क", hi: "बिक्री पश्चात म्यूटेशन शुल्क" },
    amount: pack.stampDuty.mutationFee,
    kind: "GOVT",
    basis: "Flat (Talathi / Revenue office)",
  });

  // 6. Professional fees.
  if (input.includeTitleReport) {
    lines.push({
      id: "title-report",
      label: { en: "30-Year Lawyer-Signed Title Report", mr: "३० वर्षांचा वकील-स्वाक्षरित टायटल रिपोर्ट", hi: "30-वर्षीय वकील-हस्ताक्षरित टाइटल रिपोर्ट" },
      amount: PRICING.TITLE_REPORT_30Y,
      kind: "PROFESSIONAL",
      basis: "ZameenCheck fixed fee (incl. GST)",
    });
  }
  if (input.includeSurvey) {
    lines.push({
      id: "ground-survey",
      label: { en: "Licensed Ground Surveyor Visit", mr: "परवानाधारक सर्वेक्षक भेट", hi: "लाइसेंसधारी सर्वेयर विज़िट" },
      amount: PRICING.GROUND_SURVEY,
      kind: "PROFESSIONAL",
      basis: "ZameenCheck fixed fee (incl. GST)",
    });
  }
  if (input.advocateDraftingFee > 0) {
    lines.push({
      id: "advocate-drafting",
      label: { en: "Sale deed drafting & SRO attendance (advocate)", mr: "खरेदीखत मसुदा व नोंदणी (वकील)", hi: "बिक्री विलेख ड्राफ्टिंग व रजिस्ट्री (वकील)" },
      amount: round(input.advocateDraftingFee),
      kind: "PROFESSIONAL",
      basis: "Your estimate",
    });
  }

  const govtTotal = lines.filter((l) => l.kind === "GOVT").reduce((s, l) => s + l.amount, 0);
  const professionalTotal = lines.filter((l) => l.kind === "PROFESSIONAL").reduce((s, l) => s + l.amount, 0);
  const totalLandedCost = input.dealPrice + govtTotal + professionalTotal;

  // 7. TDS — withheld from the seller, deposited by the buyer (not an extra cost).
  const tdsBase = Math.max(input.dealPrice, input.circleValue);
  const ruralAgri = input.landType === "AGRICULTURAL" && zone.isRural;
  let tds: CostBreakdown["tds"];
  if (input.sellerIsNRI) {
    tds = {
      applicable: true,
      section: "195",
      ratePct: 0,
      base: input.dealPrice,
      amount: 0,
      reason: "Seller is an NRI: Section 194-IA does not apply. TDS is deducted under Section 195 at the capital-gains rate plus surcharge & cess — you need a TAN and a CA's computation (or the seller's lower-deduction certificate).",
    };
  } else if (ruralAgri) {
    tds = {
      applicable: false,
      section: null,
      ratePct: 0,
      base: tdsBase,
      amount: 0,
      reason: "Rural agricultural land is not a 'capital asset', so Section 194-IA TDS does not apply.",
    };
  } else if (tdsBase >= TDS_194IA.threshold) {
    tds = {
      applicable: true,
      section: "194-IA",
      ratePct: TDS_194IA.ratePct,
      base: tdsBase,
      amount: round((tdsBase * TDS_194IA.ratePct) / 100),
      reason: "Consideration or stamp-duty value is ₹50 lakh or more: deduct 1% of the higher of the two and deposit it within 30 days from the end of the month using Form 26QB; give the seller Form 16B.",
    };
  } else {
    tds = {
      applicable: false,
      section: null,
      ratePct: 0,
      base: tdsBase,
      amount: 0,
      reason: "Both consideration and stamp-duty value are below ₹50 lakh, so no TDS under Section 194-IA.",
    };
  }

  const notes: Localized[] = [];
  if (valueBasis === "CIRCLE_RATE") {
    notes.push({
      en: `The ${pack.terminology.circleRate.en} value is higher than the deal price, so duty is charged on the ${pack.terminology.circleRate.en} value. The seller may also face tax under Sec. 50C if the gap exceeds 10%.`,
      mr: `${pack.terminology.circleRate.mr ?? pack.terminology.circleRate.en} मूल्य व्यवहार किमतीपेक्षा जास्त असल्याने शुल्क त्या मूल्यावर आकारले जाते.`,
      hi: `${pack.terminology.circleRate.hi ?? pack.terminology.circleRate.en} मूल्य सौदे की कीमत से अधिक है, इसलिए शुल्क उसी मूल्य पर लगेगा।`,
    });
  }
  if (input.buyerGender !== "MALE") notes.push(gc.note);
  if (zone.stampDutySlabs.length > 1) {
    notes.push({
      en: `${pack.stateName.en} uses value slabs: the slab your full property value falls into (${baseRate}%) applies to the entire value.`,
      mr: `${pack.stateName.mr ?? pack.stateName.en} मध्ये मूल्य टप्पे आहेत: संपूर्ण मूल्य ज्या टप्प्यात येते तो दर (${baseRate}%) लागू होतो.`,
      hi: `${pack.stateName.hi ?? pack.stateName.en} में मूल्य स्लैब हैं: पूरा मूल्य जिस स्लैब में आता है वही दर (${baseRate}%) लागू होती है।`,
    });
  }

  return {
    input,
    stateCode: pack.stateCode,
    zoneName: zone.name,
    rulePackVersion: pack.version,
    dutiableValue,
    valueBasis,
    baseStampDutyRatePct: baseRate,
    appliedStampDutyRatePct: appliedRate,
    genderRebatePct,
    genderNote: gc.note,
    lines,
    govtTotal,
    professionalTotal,
    totalLandedCost,
    overheadPct: ((govtTotal + professionalTotal) / input.dealPrice) * 100,
    tds,
    sellerNetPayout: input.dealPrice - tds.amount,
    notes,
    disclaimers: pack.disclaimers,
  };
}
