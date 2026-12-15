/**
 * Validates every rule pack JSON against the Zod schema, regenerates the JSON Schema
 * file used for editor autocompletion, and runs scenario assertions against the engine.
 *   npm run test:rules
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { RulePackSchema } from "@/lib/rule-engine/schema";
import { evaluateEligibility } from "@/lib/rule-engine/eligibility";
import { calculateLandedCost } from "@/lib/rule-engine/cost";
import { LAND_RECORDS, getRecordById } from "@/lib/data/land-records";
import { StateLandRulesFile, TERM_KEYS } from "@/lib/state-rules/types";
import { evaluateStateEligibility, type EligibilityAnswers } from "@/lib/state-rules/engine";
import { GLOSSARY_BY_ID } from "@/lib/data/glossary";
import { QUESTIONS, riskScore, bandOf, documentChecklist } from "@/lib/quick-check/prescreen";
import { estimateIndicative, INDICATIVE_RATES } from "@/lib/landed-cost/indicative";
import { extractFrom, pickSampleRecord } from "@/lib/lookup/doc-extract";

const dir = join(process.cwd(), "lib/rule-packs");
let failures = 0;
const check = (cond: boolean, msg: string) => {
  if (cond) console.log(`  ✓ ${msg}`);
  else {
    failures++;
    console.error(`  ✗ ${msg}`);
  }
};

writeFileSync(join(dir, "rule-pack.schema.json"), JSON.stringify(z.toJSONSchema(RulePackSchema, { io: "input" }), null, 2) + "\n");
console.log("Generated lib/rule-packs/rule-pack.schema.json");

const packs = new Map<string, z.infer<typeof RulePackSchema>>();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes("schema"))) {
  const parsed = RulePackSchema.safeParse(JSON.parse(readFileSync(join(dir, f), "utf8")));
  check(parsed.success, `${f} validates${parsed.success ? "" : `: ${parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`}`);
  if (parsed.success) {
    const ids = parsed.data.rules.map((r) => r.id);
    check(new Set(ids).size === ids.length, `${f} has unique rule ids`);
    packs.set(parsed.data.stateCode, parsed.data);
  }
}

for (const r of LAND_RECORDS) check(packs.has(r.stateCode) && packs.get(r.stateCode)!.zones.some((z) => z.id === r.zoneId), `${r.id} links to a valid zone`);

console.log("Scenario assertions");
const MH = packs.get("MH")!;
const KA = packs.get("KA")!;
const ev = (id: string, p: Parameters<typeof evaluateEligibility>[2]) => {
  const r = getRecordById(id)!;
  return evaluateEligibility(r, packs.get(r.stateCode)!, p);
};
check(ev("MH-PUN-HAV-WAGHOLI-1123-2", null).verdict === "CLEAR", "Wagholi NA plot is CLEAR");
check(ev("MH-PUN-MUL-HINJEWADI-245", "NRI_OCI").canBuy === false, "NRI cannot buy Hinjewadi farmland (FEMA)");
check(ev("MH-PUN-MUL-HINJEWADI-245", "AGRICULTURIST").canBuy === true, "Agriculturist can buy Hinjewadi farmland");
check(ev("MH-PUN-HAV-KADAMWAKVASTI-88-1A", null).findings.some((f) => f.ruleId === "MH-TUKDE-007"), "Tukde Bandi flagged on 4-guntha fragment");
check(ev("MH-PUN-MAV-KAMSHET-17", null).verdict === "RED_FLAG", "Class-II Kamshet land is RED FLAG");
check(ev("KA-BLR-BEE-VARTHUR-112-2", null).findings.some((f) => f.ruleId === "KA-REVENUE-SITE-007"), "Varthur revenue site flagged");
check(ev("KA-BLR-DEV-KUNDANA-78", "AGRICULTURIST").verdict === "RED_FLAG", "PTCL granted land is RED FLAG");
check(ev("KA-BLR-YEL-JAKKUR-21-4", "NON_FARMER").canBuy === true, "Non-farmer may buy farmland in Karnataka");

const pune = calculateLandedCost(MH, { stateCode: "MH", zoneId: "MH-PUNE-PMC", dealPrice: 10_000_000, circleValue: 8_000_000, buyerGender: "MALE", landType: "NON_AGRICULTURAL", sellerIsNRI: false, includeTitleReport: false, includeSurvey: false, advocateDraftingFee: 0 });
check(pune.govtTotal === 500_000 + 100_000 + 100_000 + 30_000 + 2_000 + 1_000, `Pune PMC ₹1 Cr: 7% + capped ₹30k reg fee (got ${pune.govtTotal})`);
check(pune.tds.amount === 100_000, "TDS 1% on ₹1 Cr");
const puneF = calculateLandedCost(MH, { ...pune.input, buyerGender: "FEMALE" });
check(puneF.appliedStampDutyRatePct === 4, "Women's 1% concession in Maharashtra");
const blr = calculateLandedCost(KA, { stateCode: "KA", zoneId: "KA-BLR-GBA", dealPrice: 4_000_000, circleValue: 4_200_000, buyerGender: "FEMALE", landType: "NON_AGRICULTURAL", sellerIsNRI: false, includeTitleReport: false, includeSurvey: false, advocateDraftingFee: 0 });
check(blr.valueBasis === "CIRCLE_RATE" && blr.appliedStampDutyRatePct === 3, "Karnataka slab 3% on guidance value, no gender rebate");
check(blr.tds.applicable === false, "No TDS below ₹50 lakh");
const rural = calculateLandedCost(KA, { ...blr.input, zoneId: "KA-BLR-GP", landType: "AGRICULTURAL", dealPrice: 9_000_000, circleValue: 0 });
check(rural.tds.applicable === false, "Rural agricultural land exempt from 194-IA");

/* ───────────── State Land Rules dataset (data/state-land-rules.json) ───────────── */
console.log("\nState Land Rules dataset");
{
  const rulesPath = join(process.cwd(), "data/state-land-rules.json");
  const parsed = StateLandRulesFile.safeParse(JSON.parse(readFileSync(rulesPath, "utf8")));
  check(parsed.success, `state-land-rules.json matches schema${parsed.success ? "" : ": " + parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  writeFileSync(join(process.cwd(), "data/state-land-rules.schema.json"), JSON.stringify(z.toJSONSchema(StateLandRulesFile), null, 2) + "\n");
  if (parsed.success) {
    const file = parsed.data;
    const lgd = JSON.parse(readFileSync(join(process.cwd(), "public/data/locations/states.json"), "utf8")) as { c: number; ut: boolean }[];
    const codes = new Set(file.states.map((s) => s.stateCode));
    check(codes.size === file.states.length, "no duplicate state codes");
    check(lgd.every((s) => codes.has(s.c)) && codes.size === lgd.length, `covers all ${lgd.length} LGD States / UTs (28 states + 8 UTs)`);
    check(file.states.filter((s) => s.type === "UT").length === 8 && lgd.every((s) => file.states.find((x) => x.stateCode === s.c)!.type === (s.ut ? "UT" : "STATE")), "State / UT types match LGD");
    const glossMiss = file.states.flatMap((s) => TERM_KEYS.map((k) => s.localTerminology[k].glossaryId).filter((g): g is string => !!g && !GLOSSARY_BY_ID[g]));
    check(glossMiss.length === 0, `every glossaryId exists${glossMiss.length ? ": missing " + [...new Set(glossMiss)].join(", ") : ""}`);
    check(file.states.filter((s) => s.coverage === "DETAILED").map((s) => s.stateCode).sort().join() === "27,29", "MH and KA carry detailed rulebooks");

    const get = (c: number) => file.states.find((s) => s.stateCode === c)!;
    const v = (c: number, a: EligibilityAnswers) => evaluateStateEligibility(get(c), a, file.general).verdict;
    check(v(27, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PERMISSION", "MH: non-agriculturist farmland needs s.63 permission");
    check(v(27, { buyer: "RESIDENT_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PERMITTED", "MH: agriculturist may buy farmland");
    check(v(27, { buyer: "RESIDENT_AGRICULTURIST", land: "AGRICULTURAL", purpose: "RESIDENTIAL" }) === "PERMISSION", "MH: building a home on farmland needs NA conversion");
    check(v(29, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PERMITTED", "KA: non-agriculturist may buy farmland since 2020");
    for (const c of [27, 29, 8, 33]) check(v(c, { buyer: "NRI_OCI", land: "AGRICULTURAL", purpose: "FARMING" }) === "PROHIBITED", `${get(c).stateName}: NRI farmland prohibited (FEMA)`);
    check(v(29, { buyer: "NRI_OCI", land: "NON_AGRICULTURAL", purpose: "RESIDENTIAL" }) === "PERMITTED", "KA: NRI may buy a residential plot");
    check(v(2, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "NON_AGRICULTURAL", purpose: "RESIDENTIAL" }) === "PERMISSION", "HP: s.118 permission even for a house plot");
    check(v(5, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PROHIBITED", "UK: outsiders barred from farmland in hill districts");
    check(v(13, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "NON_AGRICULTURAL", purpose: "RESIDENTIAL" }) === "PROHIBITED", "Nagaland: outsiders cannot buy land (Art. 371A)");
    check(v(8, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PERMITTED", "RJ: open to non-agriculturists");
    check(v(24, { buyer: "RESIDENT_NON_AGRICULTURIST", land: "AGRICULTURAL", purpose: "FARMING" }) === "PERMISSION", "GJ: non-agriculturists need s.63 permission");
    check(file.states.every((s) => v(s.stateCode, { buyer: "RESIDENT_AGRICULTURIST", land: "PROTECTED", purpose: "FARMING" }) === "PROHIBITED"), "Protected land is high-risk in every state");
    check(v(33, { buyer: "COMPANY_TRUST", land: "NON_AGRICULTURAL", purpose: "COMMERCIAL" }) === "PERMISSION", "TN: plotted development needs layout + RERA");
  }
}

console.log("\nBuyer journey: pre-screener, indicative cost, document extraction");
{
  const safe = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.risky === "yes" ? "no" : "yes"])) as Parameters<typeof riskScore>[0];
  const risky = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.risky])) as Parameters<typeof riskScore>[0];
  check(QUESTIONS.reduce((s, q) => s + q.weight, 0) === 100, "pre-screener weights sum to 100");
  check(riskScore(safe) === 0 && bandOf(0) === "LOW", "all-safe answers score 0 (LOW)");
  check(riskScore(risky) === 100 && bandOf(100) === "HIGH", "all-risky answers score 100 (HIGH)");
  check(riskScore({ title: "unsure" }) === 18, "'Not sure' counts as 70% of the weight");
  const terms = { ror: "7/12", mutation: "Ferfar" };
  check(documentChecklist(safe, terms).length === 4, "base checklist has 4 documents");
  check(documentChecklist(risky, terms).some((d) => d.id === "noc") && documentChecklist(risky, terms).some((d) => d.text.en.includes("7/12")), "risky answers add heir NOC and use local record names");

  const base = { dealPrice: 10_000_000, circleValue: 8_000_000, buyerGender: "MALE" as const, landType: "NON_AGRICULTURAL" as const, sellerIsNRI: false, includeTitleReport: true, includeSurvey: false, advocateDraftingFee: 15_000 };
  const up = estimateIndicative({ ...base, lgdStateCode: 9, stateName: "Uttar Pradesh" });
  check(up.lines.find((l) => l.id === "stamp")!.amount === 700_000, "UP: 7% stamp duty on ₹1 crore");
  const upF = estimateIndicative({ ...base, buyerGender: "FEMALE", lgdStateCode: 9, stateName: "Uttar Pradesh" });
  check(upF.appliedStampDutyRatePct === 6, "UP: women's concession applied (6%)");
  const hr = estimateIndicative({ ...base, lgdStateCode: 6, stateName: "Haryana" });
  check(hr.lines.find((l) => l.id === "reg")!.amount === 50_000, "HR: registration fee capped at ₹50,000");
  const gjF = estimateIndicative({ ...base, buyerGender: "FEMALE", lgdStateCode: 24, stateName: "Gujarat" });
  check(gjF.lines.find((l) => l.id === "reg")!.amount === 0, "GJ: registration waived for women");
  check(up.tds.section === "194-IA" && up.tds.amount === 100_000, "TDS 194-IA at 1% above ₹50 lakh");
  check(Object.values(INDICATIVE_RATES).every((r) => r.stamp > 0 && r.reg >= 0 && r.naPct >= 0), "indicative table has sane rates");

  const rec = pickSampleRecord("ROR", { stateCode: 29 });
  check(rec.stateCode === "KA", "RTC upload picks a Karnataka sample");
  const ex = extractFrom(getRecordById(rec.id)!, "ROR");
  check(ex.fields.length >= 6 && ex.flags.every((f) => f.text.en.length > 0), "extraction returns fields and labelled red flags");
}

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll rule packs valid and scenarios pass.");
