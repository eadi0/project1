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

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll rule packs valid and scenarios pass.");
