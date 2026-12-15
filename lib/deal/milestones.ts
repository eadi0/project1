/**
 * Buyer-facing view of an order: four milestone gates the token escrow waits on.
 * Derived purely from order state (+ the plot's intel when loaded), so it never
 * disagrees with the 6-stage operational timeline or the escrow gates.
 */
import type { EscrowGateKey, FamilyNode, HazardOverlay, Localized, Order } from "@/lib/types/domain";

export type MilestoneKey = "NOTICE_ROR" | "FAMILY_NOC" | "SURVEY_HAZARD" | "DEED_MUTATION";
export type MilestoneStatus = "DONE" | "ACTIVE" | "PENDING" | "BLOCKED";

export interface MilestoneCheck {
  id: string;
  label: Localized;
  /** true = cleared, false = failed (blocks the gate), null = not yet known. */
  ok: boolean | null;
  detail?: Localized;
}

export interface Milestone {
  key: MilestoneKey;
  /** `{ror}` / `{mut}` are replaced with the state's own record names. */
  title: Localized;
  status: MilestoneStatus;
  checks: MilestoneCheck[];
  /** Escrow gate this milestone satisfies, if any. */
  gate?: EscrowGateKey;
}

const PUBLIC_NOTICE_DAYS = 15;
const DAY = 86_400_000;

const pass = (order: Order, id: string): boolean | null => {
  const a = order.checklist[id]?.answer;
  return a == null ? null : a === "FAIL" ? false : true;
};
const all = (xs: (boolean | null)[]): boolean | null => (xs.some((x) => x === false) ? false : xs.every((x) => x === true) ? true : null);

export function buyerMilestones(order: Order, intel?: { familyTree: FamilyNode[]; hazards: HazardOverlay[] } | null, now = Date.now()): Milestone[] {
  const stage = (k: string) => order.stages.find((s) => s.key === k)?.status;
  const noticeEnds = new Date(order.createdAt).getTime() + PUBLIC_NOTICE_DAYS * DAY;
  const daysLeft = Math.max(0, Math.ceil((noticeEnds - now) / DAY));
  const missing = intel ? intel.familyTree.filter((n) => n.status === "MISSING_RELEASE").length : null;
  const affected = intel ? intel.hazards.filter((h) => h.status === "AFFECTED").length : null;
  const s = order.survey;
  const hasSurvey = order.products.includes("GROUND_SURVEY");

  const raw: Omit<Milestone, "status">[] = [
    {
      key: "NOTICE_ROR",
      title: { en: "Public Notice & {ror} Check", mr: "जाहीर नोटीस व {ror} तपासणी", hi: "सार्वजनिक सूचना व {ror} जाँच" },
      checks: [
        { id: "ror", label: { en: "{ror}, {mut} entries & map pulled from the portal", mr: "{ror}, {mut} नोंदी व नकाशा पोर्टलवरून घेतले", hi: "{ror}, {mut} प्रविष्टियाँ व नक्शा पोर्टल से लिए गए" }, ok: stage("PUBLIC_RECORD_PULL") === "DONE" ? true : null },
        { id: "ec", label: { en: "30-year encumbrance search is nil", mr: "३० वर्षांचा बोजा शोध निरंक", hi: "30 वर्ष की भार खोज शून्य" }, ok: all([pass(order, "nil-ec"), pass(order, "chain-30y")]) },
        {
          id: "notice",
          label: { en: `Public notice: ${PUBLIC_NOTICE_DAYS}-day objection window`, mr: `जाहीर नोटीस: ${PUBLIC_NOTICE_DAYS} दिवसांची हरकत मुदत`, hi: `सार्वजनिक सूचना: ${PUBLIC_NOTICE_DAYS} दिन की आपत्ति अवधि` },
          ok: daysLeft === 0 ? true : null,
          detail: daysLeft ? { en: `${daysLeft} day(s) left for objections`, mr: `हरकतींसाठी ${daysLeft} दिवस बाकी`, hi: `आपत्तियों के लिए ${daysLeft} दिन शेष` } : undefined,
        },
      ],
    },
    {
      key: "FAMILY_NOC",
      gate: "TITLE_CLEARED",
      title: { en: "Family Tree & Heir NOC", mr: "वंशावळ व वारस ना-हरकत", hi: "वंशावली व वारिस NOC" },
      checks: [
        {
          id: "heirs",
          label: { en: "Every legal heir has signed a release / NOC", mr: "प्रत्येक कायदेशीर वारसाने हक्कसोड / ना-हरकत दिली", hi: "हर कानूनी वारिस ने त्याग / NOC पर हस्ताक्षर किए" },
          ok: missing != null && missing > 0 && pass(order, "all-heirs-consent") !== true ? false : pass(order, "all-heirs-consent"),
          detail: missing ? { en: `${missing} heir release(s) missing on the family tree`, mr: `वंशावळीत ${missing} वारसांची हक्कसोड बाकी`, hi: `वंशावली में ${missing} वारिस त्याग शेष` } : undefined,
        },
        { id: "courts", label: { en: "No pending civil or revenue-court case", mr: "दिवाणी किंवा महसूल न्यायालयात प्रकरण नाही", hi: "कोई लंबित दीवानी या राजस्व मुकदमा नहीं" }, ok: all([pass(order, "ecourts-civil"), pass(order, "revenue-court")]) },
        {
          id: "cert",
          label: { en: "Advocate's signed title certificate: CLEAR", mr: "वकिलांचे स्वाक्षरीत टायटल प्रमाणपत्र: स्पष्ट", hi: "अधिवक्ता का हस्ताक्षरित टाइटल प्रमाणपत्र: स्पष्ट" },
          ok: order.certificate ? order.certificate.verdict === "CLEAR" : null,
        },
      ],
    },
    {
      key: "SURVEY_HAZARD",
      title: { en: "Physical Survey (Mojani) & Hazard Check", mr: "प्रत्यक्ष मोजणी व धोका तपासणी", hi: "भौतिक सर्वे (पैमाइश) व खतरा जाँच" },
      checks: [
        {
          id: "boundary",
          label: { en: "Licensed surveyor: boundary matches, no encroachment", mr: "परवानाधारक भूमापक: हद्द जुळते, अतिक्रमण नाही", hi: "लाइसेंसी सर्वेयर: सीमा मेल खाती है, कोई अतिक्रमण नहीं" },
          ok: s ? s.boundaryMatch && !s.encroachmentFound : null,
          detail: !hasSurvey ? { en: "Ground survey not ordered — add it to clear this gate", mr: "प्रत्यक्ष मोजणी मागवलेली नाही", hi: "ग्राउंड सर्वे ऑर्डर नहीं किया गया" } : undefined,
        },
        { id: "road", label: { en: "Legal access road confirmed on the ground", mr: "कायदेशीर रस्ता प्रत्यक्ष तपासला", hi: "कानूनी रास्ता मौके पर पुष्ट" }, ok: s ? s.accessRoad : null },
        {
          id: "hazard",
          label: { en: "Outside flood lines, road widening & reservations", mr: "पूररेषा, रस्ता रुंदीकरण व आरक्षणाबाहेर", hi: "बाढ़ रेखा, सड़क चौड़ीकरण व आरक्षण से बाहर" },
          ok: affected == null ? pass(order, "acquisition-reservation") : affected > 0 ? false : pass(order, "acquisition-reservation") ?? true,
        },
      ],
    },
    {
      key: "DEED_MUTATION",
      gate: "MUTATION_CERTIFIED",
      title: { en: "Sale Deed & {mut}", mr: "खरेदीखत व {mut}", hi: "बैनामा व {mut}" },
      checks: [
        { id: "deed", label: { en: "Sale deed registered at the Sub-Registrar", mr: "दुय्यम निबंधकाकडे खरेदीखत नोंदवले", hi: "उप-पंजीयक के यहाँ बैनामा पंजीकृत" }, ok: order.registration ? true : order.certificate?.verdict === "RED_FLAG" ? false : null },
        { id: "mutation", label: { en: "{mut} certified in your name", mr: "तुमच्या नावे {mut} प्रमाणित", hi: "आपके नाम {mut} प्रमाणित" }, ok: order.mutation?.status === "CERTIFIED" ? true : null },
      ],
    },
  ];

  let activeSet = false;
  return raw.map((m) => {
    const v = all(m.checks.map((c) => c.ok));
    let status: MilestoneStatus;
    if (v === true) status = "DONE";
    else if (v === false) status = "BLOCKED";
    else if (!activeSet) {
      status = "ACTIVE";
      activeSet = true;
    } else status = "PENDING";
    if (status === "BLOCKED") activeSet = true;
    return { ...m, status };
  });
}
