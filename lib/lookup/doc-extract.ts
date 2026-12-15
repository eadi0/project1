/**
 * Mock OCR for uploaded land documents. The demo does not read the file: it
 * returns the fields a production OCR pass would extract, taken from a sample
 * record, plus red flags computed from those fields. The UI says so plainly.
 */
import type { LandRecord, Localized } from "@/lib/types/domain";
import { LAND_RECORDS, getRecordById } from "@/lib/data/land-records";

export type DocKind = "ROR" | "INDEX_II" | "EC";

export interface ExtractedField {
  label: Localized;
  value: string;
}

export interface RedFlag {
  severity: "BLOCK" | "WARN";
  text: Localized;
}

export interface Extraction {
  record: LandRecord;
  kind: DocKind;
  fields: ExtractedField[];
  flags: RedFlag[];
  confidence: number;
}

const L = (en: string, mr = en, hi = en): Localized => ({ en, mr, hi });
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Which sample stands in for the upload: the active plot's record, else a state-appropriate one. */
export function pickSampleRecord(kind: DocKind, opts: { activeRecordId?: string; stateCode?: number | null }): LandRecord {
  const active = opts.activeRecordId ? getRecordById(opts.activeRecordId) : undefined;
  if (active) return active;
  const pack = opts.stateCode === 29 ? "KA" : "MH";
  const pool = LAND_RECORDS.filter((r) => r.stateCode === pack);
  // Prefer a record with something to find, so the demo shows the red-flag breakdown.
  const flagged = pool.find((r) => r.encumbrances.length || r.litigation.length || r.owners.length > 1);
  return (kind === "INDEX_II" ? pool.find((r) => r.titleChain.length > 1) : flagged) ?? pool[0] ?? LAND_RECORDS[0];
}

export function extractFrom(record: LandRecord, kind: DocKind): Extraction {
  const survey = record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo;
  const place = `${record.village}, ${record.taluka}, ${record.district}`;
  const fields: ExtractedField[] = [];
  const flags: RedFlag[] = [];

  if (kind === "ROR" || kind === "EC") {
    fields.push({ label: L("Survey / Gat No.", "सर्व्हे / गट क्र.", "सर्वे / गट सं."), value: survey });
    fields.push({ label: L("Village", "गाव", "गाँव"), value: place });
    fields.push({ label: L("Owner(s) & share", "मालक व हिस्सा", "मालिक व हिस्सा"), value: record.owners.map((o) => `${o.name} (${o.share})`).join("; ") });
    fields.push({ label: L("Area", "क्षेत्र", "क्षेत्रफल"), value: `${record.areaSqm.toLocaleString("en-IN")} sq.m` });
    fields.push({ label: L("Land class", "जमीन प्रकार", "भूमि वर्ग"), value: record.landClass.replace(/_/g, " ").toLowerCase() });
    fields.push({ label: L("Mutation entries", "फेरफार नोंदी", "नामांतरण प्रविष्टियाँ"), value: record.mutations.map((m) => `${m.number} ${m.type}`).join(", ") || "—" });
    fields.push({ label: L("Other rights / charges", "इतर हक्क / बोजा", "अन्य अधिकार / भार"), value: record.encumbrances.map((e) => `${e.holder}${e.amount ? ` ${inr(e.amount)}` : ""}`).join("; ") || "Nil" });
  } else {
    const last = record.titleChain[record.titleChain.length - 1];
    const value = record.circleRatePerSqm * record.areaSqm;
    fields.push({ label: L("Document no. / SRO", "दस्त क्र. / कार्यालय", "दस्तावेज़ सं. / कार्यालय"), value: last?.documentRef ?? "—" });
    fields.push({ label: L("Instrument & year", "दस्त प्रकार व वर्ष", "दस्तावेज़ प्रकार व वर्ष"), value: last ? `${last.instrument}, ${last.year}` : "—" });
    fields.push({ label: L("Seller → Buyer", "लिहून देणार → घेणार", "विक्रेता → क्रेता"), value: last ? `${last.from} → ${last.to}` : "—" });
    fields.push({ label: L("Property", "मिळकत", "संपत्ति"), value: `${survey}, ${place}` });
    fields.push({ label: L("Government value today", "आजचे शासकीय मूल्य", "आज का सरकारी मूल्य"), value: inr(value) });
  }

  if (record.owners.length > 1)
    flags.push({ severity: "WARN", text: L(`Joint ownership: all ${record.owners.length} co-owners must sign the sale deed`, `संयुक्त मालकी: सर्व ${record.owners.length} सहमालकांची खरेदीखतावर सही आवश्यक`, `संयुक्त स्वामित्व: सभी ${record.owners.length} सह-मालिकों के हस्ताक्षर ज़रूरी`) });
  for (const o of record.owners) if (o.remark) flags.push({ severity: "WARN", text: L(`${o.name}: ${o.remark}`) });
  for (const e of record.encumbrances)
    flags.push({ severity: e.kind === "COURT_ATTACHMENT" ? "BLOCK" : "WARN", text: L(`${e.kind.replace(/_/g, " ").toLowerCase()}: ${e.holder}${e.amount ? ` (${inr(e.amount)})` : ""} — ${e.note}`) });
  for (const c of record.litigation.filter((x) => x.status === "PENDING"))
    flags.push({ severity: "BLOCK", text: L(`Pending case ${c.caseNumber} at ${c.forum}: ${c.summary}`) });
  for (const m of record.mutations.filter((x) => x.status === "PENDING"))
    flags.push({ severity: "WARN", text: L(`Mutation ${m.number} (${m.type}) is still pending`, `फेरफार ${m.number} (${m.type}) अजून प्रलंबित`, `नामांतरण ${m.number} (${m.type}) अभी लंबित`) });
  for (const t of record.titleChain.filter((x) => !x.verified))
    flags.push({ severity: "WARN", text: L(`Title link ${t.year} (${t.instrument}) not yet verified at the SRO`, `${t.year} चा दस्त (${t.instrument}) अजून पडताळलेला नाही`, `${t.year} का दस्तावेज़ (${t.instrument}) अभी सत्यापित नहीं`) });
  if (record.mapMatch.status !== "MATCH") {
    const pct = ((record.mapMatch.mapAreaSqm - record.mapMatch.recordAreaSqm) / record.mapMatch.recordAreaSqm) * 100;
    flags.push({ severity: Math.abs(pct) > 10 ? "BLOCK" : "WARN", text: L(`Map area differs from the record by ${pct.toFixed(1)}%`, `नकाशावरील क्षेत्र अभिलेखापेक्षा ${pct.toFixed(1)}% वेगळे`, `नक्शे का क्षेत्रफल अभिलेख से ${pct.toFixed(1)}% अलग`) });
  }
  if (record.landClass === "AGRICULTURAL" && !record.naOrderRef)
    flags.push({ severity: "WARN", text: L("Agricultural land with no NA conversion order on record", "अकृषिक (NA) आदेश नसलेली शेतजमीन", "बिना NA रूपांतरण आदेश वाली कृषि भूमि") });
  if (record.isGrantedSCSTLand) flags.push({ severity: "BLOCK", text: L("Granted SC/ST land: transfer needs prior Government permission", "अनुदानित SC/ST जमीन: हस्तांतरणासाठी शासनाची पूर्वपरवानगी आवश्यक", "अनुदानित SC/ST भूमि: हस्तांतरण हेतु सरकार की पूर्व अनुमति आवश्यक") });
  if (record.acquisitionNotified) flags.push({ severity: "BLOCK", text: L("Land acquisition has been notified on this parcel", "या जमिनीवर भूसंपादन अधिसूचित", "इस भूमि पर अधिग्रहण अधिसूचित") });

  return { record, kind, fields, flags, confidence: kind === "INDEX_II" ? 0.93 : 0.96 };
}
