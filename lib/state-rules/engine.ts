import type { StateLandRules, StateLandRulesFile, Verdict } from "./types";

/**
 * Buyer eligibility for one State / UT — a pure function over the statutory
 * dataset. It answers "may this kind of buyer acquire this kind of land here,
 * and what must happen first?" It does not look at a specific parcel; the
 * record-level rule packs (lib/rule-packs) do that for MH and KA.
 */

export const BUYER_KINDS = ["RESIDENT_AGRICULTURIST", "RESIDENT_NON_AGRICULTURIST", "NRI_OCI", "COMPANY_TRUST"] as const;
export const LAND_KINDS = ["AGRICULTURAL", "NON_AGRICULTURAL", "PROTECTED"] as const;
export const PURPOSES = ["FARMING", "RESIDENTIAL", "COMMERCIAL"] as const;
export type BuyerKind = (typeof BUYER_KINDS)[number];
export type LandKind = (typeof LAND_KINDS)[number];
export type Purpose = (typeof PURPOSES)[number];

export interface EligibilityAnswers {
  buyer: BuyerKind;
  land: LandKind;
  purpose: Purpose;
}

export interface Reason {
  verdict: Verdict;
  text: string;
  /** Statute or rule the reason rests on, when there is one. */
  basis?: string;
}

export interface StateEligibilityResult {
  stateCode: number;
  verdict: Verdict;
  headline: string;
  reasons: Reason[];
  permissions: string[];
  documents: string[];
  redFlags: string[];
}

const RANK: Record<Verdict, number> = { PERMITTED: 0, PERMISSION: 1, PROHIBITED: 2 };
const worst = (a: Verdict, b: Verdict): Verdict => (RANK[a] >= RANK[b] ? a : b);
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

export function evaluateStateEligibility(rules: StateLandRules, a: EligibilityAnswers, general?: StateLandRulesFile["general"]): StateEligibilityResult {
  const T = rules.localTerminology;
  const ar = rules.agriculturistRestriction;
  const reasons: Reason[] = [];
  const permissions: string[] = [];
  const redFlags: string[] = [];
  const documents: string[] = [
    `${T.recordOfRights.en} — current, digitally signed, with the seller named as owner`,
    `${T.mutationRecord.en} history covering at least 30 years`,
    `${T.cadastralMap.en} for the ${T.parcelNumber.short}, checked against the ground`,
    "Encumbrance Certificate / registry search for 30 years",
    "Seller KYC (Aadhaar / PAN) matching every owner on record, plus consent of all co-owners and legal heirs",
  ];
  const push = (verdict: Verdict, text: string, basis?: string) => reasons.push({ verdict, text, basis });

  /* 1 ── the land itself */
  if (a.land === "PROTECTED") {
    push("PROHIBITED", `Tribal, forest, assigned and other protected land in ${rules.stateName}: ${rules.protectedLand}`);
    permissions.push("Ordinarily none available to a general buyer. Where the law allows a transfer at all, it is only to an eligible member of the protected community, with Collector / government sanction.");
    redFlags.push("A seller who offers protected land 'with permission to follow', on a long lease or by power of attorney is selling you a void title.");
  } else if (a.land === "AGRICULTURAL") {
    if (a.buyer === "NRI_OCI") {
      push("PROHIBITED", "NRIs and OCI cardholders cannot buy agricultural land, plantation property or a farmhouse anywhere in India without RBI approval.", "FEMA (Non-Debt Instruments) Rules, 2019");
    } else {
      const key = a.buyer === "RESIDENT_AGRICULTURIST" ? "agriculturist" : a.buyer === "COMPANY_TRUST" ? "company" : "nonAgriculturist";
      const v = ar.whoCanBuy[key];
      const who = a.buyer === "RESIDENT_AGRICULTURIST" ? "An agriculturist" : a.buyer === "COMPANY_TRUST" ? "A company or trust" : "A non-agriculturist";
      push(v, v === "PERMITTED" ? `${who} may buy agricultural land in ${rules.stateName}. ${ar.summary}` : v === "PERMISSION" ? `${who} needs prior government permission to buy agricultural land in ${rules.stateName}. ${ar.summary}` : `${who} cannot buy agricultural land in ${rules.stateName}. ${ar.summary}`, rules.governingActs[0]?.name);
      if (v === "PERMISSION" && ar.permissionRoute) permissions.push(ar.permissionRoute);
      if (a.buyer === "RESIDENT_AGRICULTURIST" && ar.status !== "OPEN") documents.push("Proof of agriculturist status (your own Record of Rights or an agriculturist certificate), checked with the Sub-Registrar before the token");
      push("PERMITTED", `Your total agricultural holding after this purchase must stay within the ceiling: ${rules.landCeilingLimit}`);
    }
  } else {
    const key = a.buyer === "NRI_OCI" ? "nriOci" : a.buyer === "COMPANY_TRUST" ? "company" : "residentIndian";
    const v = rules.nonAgriculturalPlots[key];
    push(v, `${v === "PERMITTED" ? "Converted / residential / commercial plots are open to you here." : v === "PERMISSION" ? "Even a converted plot needs prior permission for a buyer like you here." : "Buyers like you cannot acquire land here."} ${rules.nonAgriculturalPlots.note}`);
    if (v === "PERMISSION" && ar.permissionRoute) permissions.push(ar.permissionRoute);
    if (a.buyer === "NRI_OCI" && v !== "PROHIBITED") push("PERMITTED", "FEMA allows NRIs / OCIs to buy residential and commercial property; pay only from NRE / NRO / FCNR accounts.", "FEMA (Non-Debt Instruments) Rules, 2019");
    documents.push(`Conversion order — ${rules.naConversionRule.name} — and proof that conversion charges are paid`);
    documents.push("Approved layout / sub-division plan and local-body property-tax record");
  }

  if (ar.status === "TRIBAL_OR_HILL_PROTECTED" && a.land !== "PROTECTED" && a.buyer !== "NRI_OCI") {
    reasons.push({ verdict: "PERMITTED", text: `This verdict assumes you are not domiciled in ${rules.stateName} or a member of its protected communities; locals are governed by different rules.` });
  }

  /* 2 ── purpose vs land */
  if (a.land === "AGRICULTURAL" && a.purpose !== "FARMING") {
    push("PERMISSION", `To build a ${a.purpose === "RESIDENTIAL" ? "home" : "commercial or plotted project"} on agricultural land you first need conversion: ${rules.naConversionRule.summary}`, rules.naConversionRule.name);
    permissions.push(`${rules.naConversionRule.name} — from ${rules.naConversionRule.authorities.join(", ")}`);
    redFlags.push("Do not rely on a promise that the seller will 'get NA / CLU done after the sale' — make conversion a condition precedent in the agreement.");
  }
  if (a.land === "NON_AGRICULTURAL" && a.purpose === "FARMING") {
    redFlags.push("Converted (NA) land is not meant for farming, and reverting it is rarely possible; you may be paying a premium for conversion you will not use.");
  }
  if (a.purpose === "COMMERCIAL" && a.land !== "PROTECTED") {
    push("PERMISSION", `Plotted or commercial development needs layout / building approval, and ${general?.rera ?? "state RERA registration before sale."}`, "RERA, 2016");
    permissions.push("Layout or building-plan approval from the planning authority, and RERA registration before marketing plots");
  }
  if (a.buyer === "COMPANY_TRUST") documents.push("Board / trustee resolution authorising the purchase, and charter documents showing land-holding is within objects");
  if (a.buyer === "NRI_OCI") documents.push("Passport / OCI card, PAN, and bank-trail of NRE / NRO / FCNR remittances");

  const verdict = reasons.reduce<Verdict>((v, r) => worst(v, r.verdict), "PERMITTED");
  const headline =
    verdict === "PERMITTED" ? `Permitted in ${rules.stateName}, subject to the checks below` : verdict === "PERMISSION" ? `Requires prior government permission in ${rules.stateName}` : `Prohibited / high legal risk in ${rules.stateName}`;

  return {
    stateCode: rules.stateCode,
    verdict,
    headline,
    reasons,
    permissions: uniq(permissions),
    documents: uniq(documents),
    redFlags: uniq([...redFlags, ...rules.redFlags, general?.benami ?? ""]),
  };
}
