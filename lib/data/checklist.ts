import type { Localized, StageKey } from "@/lib/types/domain";

export interface ChecklistItem {
  id: string;
  label: Localized;
  guidance: string;
  /** A FAIL on a critical item makes the certificate a RED FLAG. */
  critical: boolean;
  /** Deal-tracker stage this item completes (when every item for that stage is answered). */
  stage: Extract<StageKey, "EC_SEARCH_30Y" | "ECOURTS_CHECK"> | null;
  sources: string[];
}

/** Standardised 12-point verification checklist used by every empanelled advocate. */
export const CHECKLIST: ChecklistItem[] = [
  {
    id: "owner-id-match",
    label: { en: "Seller identity matches Record of Rights", mr: "विक्रेत्याची ओळख हक्क नोंदीशी जुळते", hi: "विक्रेता की पहचान अधिकार अभिलेख से मेल खाती है" },
    guidance: "Match Aadhaar/PAN name, father's/husband's name and photo with every owner on the 7/12 or RTC.",
    critical: true,
    stage: null,
    sources: ["7/12 / RTC", "Seller KYC"],
  },
  {
    id: "all-heirs-consent",
    label: { en: "All co-owners / legal heirs are parties", mr: "सर्व सहमालक / वारस पक्षकार आहेत", hi: "सभी सह-स्वामी / वारिस पक्षकार हैं" },
    guidance: "Cross-check family tree / heirship mutation. Daughters have equal coparcenary rights (HSA 2005).",
    critical: true,
    stage: null,
    sources: ["Mutation register", "Family tree / Vamshavruksha"],
  },
  {
    id: "chain-30y",
    label: { en: "30-year chain of title complete", mr: "३० वर्षांची मालकी साखळी पूर्ण", hi: "30 वर्ष की स्वामित्व श्रृंखला पूर्ण" },
    guidance: "Every transfer since 30 years supported by a registered instrument or certified mutation.",
    critical: true,
    stage: "EC_SEARCH_30Y",
    sources: ["IGR Index-II / Kaveri", "Certified copies"],
  },
  {
    id: "nil-ec",
    label: { en: "Nil Encumbrance (or all charges explained)", mr: "बोजा नाही (किंवा सर्व बोजे स्पष्ट)", hi: "कोई भार नहीं (या सभी भार स्पष्ट)" },
    guidance: "30-year EC / Index-II search; any mortgage must have a release deed or a tripartite payoff plan.",
    critical: true,
    stage: "EC_SEARCH_30Y",
    sources: ["EC Form 15/16", "Index-II"],
  },
  {
    id: "mutation-certified",
    label: { en: "Mutation entries certified & consistent", mr: "फेरफार प्रमाणित व सुसंगत", hi: "म्यूटेशन प्रविष्टियां प्रमाणित व सुसंगत" },
    guidance: "No pending / rejected Ferfar or MR; property tax and revenue dues paid up.",
    critical: false,
    stage: "EC_SEARCH_30Y",
    sources: ["Ferfar / MR register", "Tax receipts"],
  },
  {
    id: "land-use-conversion",
    label: { en: "Land classification & NA / DC conversion verified", mr: "जमीन वर्गीकरण व NA / DC रूपांतरण तपासले", hi: "भूमि वर्गीकरण व NA / DC रूपांतरण सत्यापित" },
    guidance: "Conversion order genuine, conditions complied with, conversion tax paid; zone as per DP / Master Plan.",
    critical: true,
    stage: null,
    sources: ["NA / DC order", "DP / Master Plan zone certificate"],
  },
  {
    id: "tenure-restrictions",
    label: { en: "No tenure restriction (Class-II, grant, PTCL, Tukde Bandi)", mr: "धारणा निर्बंध नाही (वर्ग-२, अनुदान, PTCL, तुकडेबंदी)", hi: "कोई धारणा प्रतिबंध नहीं (वर्ग-2, अनुदान, PTCL, तुकड़ाबंदी)" },
    guidance: "Check tenure column, grant history and fragmentation standard area.",
    critical: true,
    stage: null,
    sources: ["7/12 tenure column", "Grant register"],
  },
  {
    id: "layout-approval",
    label: { en: "Layout / building plan approval", mr: "लेआउट / बांधकाम नकाशा मंजुरी", hi: "लेआउट / भवन नक्शा स्वीकृति" },
    guidance: "PMC / PCMC / PMRDA / BDA / BMRDA sanction; civic amenity & road areas relinquished.",
    critical: false,
    stage: null,
    sources: ["Sanctioned layout", "Relinquishment deed"],
  },
  {
    id: "rera-check",
    label: { en: "RERA registration (if plotted project)", mr: "रेरा नोंदणी (प्लॉटिंग प्रकल्प असल्यास)", hi: "RERA पंजीकरण (यदि प्लॉटेड प्रोजेक्ट)" },
    guidance: "MahaRERA / K-RERA number valid, plot listed in the registered project; mark N/A for individual resale.",
    critical: true,
    stage: null,
    sources: ["MahaRERA / K-RERA portal"],
  },
  {
    id: "ecourts-civil",
    label: { en: "e-Courts civil litigation search", mr: "ई-कोर्ट्स दिवाणी खटला शोध", hi: "ई-कोर्ट्स दीवानी मुकदमा खोज" },
    guidance: "Search by survey number, village and every owner's name in district courts, High Court, DRT.",
    critical: true,
    stage: "ECOURTS_CHECK",
    sources: ["e-Courts services", "High Court case status", "DRT"],
  },
  {
    id: "revenue-court",
    label: { en: "Revenue court / tribunal check", mr: "महसूल न्यायालय / न्यायाधिकरण तपासणी", hi: "राजस्व न्यायालय / न्यायाधिकरण जांच" },
    guidance: "Tehsildar, SDO / AC, Collector / DC and Tribunal (RTS / Land Tribunal) appeals.",
    critical: true,
    stage: "ECOURTS_CHECK",
    sources: ["RCMS (MH)", "RCCMS (KA)"],
  },
  {
    id: "acquisition-reservation",
    label: { en: "No acquisition / DP reservation", mr: "संपादन / आराखडा आरक्षण नाही", hi: "कोई अधिग्रहण / DP आरक्षण नहीं" },
    guidance: "Check Gazette, ring road / highway / KIADB / MIDC notifications and DP reservations.",
    critical: true,
    stage: null,
    sources: ["Gazette", "DP / Zoning certificate"],
  },
];

export const CHECKLIST_IDS = CHECKLIST.map((c) => c.id);
