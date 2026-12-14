import type { FamilyNode, HazardOverlay, Localized } from "@/lib/types/domain";

/**
 * Plot-intelligence layer for the mock dataset: seller family trees, ground
 * boundary deltas, planning hazards and the appreciation model inputs.
 * In production these come from (a) the advocate's genealogy affidavit and
 * mutation register, (b) the surveyor's DGPS boundary, and (c) Development Plan /
 * Revised Master Plan GIS layers. All names and distances are fictitious.
 */

type RawHazard = Omit<HazardOverlay, "status">;

export interface RawIntel {
  familyTree: FamilyNode[];
  encroachments: Array<{ edge: number; depthM: number; by: Localized }>;
  reliefM: number;
  hazards: RawHazard[];
  appreciation: { score: number; drivers: Localized[]; drags: Localized[] };
}

const rel = {
  owner: { en: "Owner on record", mr: "अभिलेखावरील मालक", hi: "अभिलेख पर मालिक" },
  coOwner: { en: "Co-owner on record", mr: "अभिलेखावरील सहमालक", hi: "अभिलेख पर सह-मालिक" },
  spouse: { en: "Spouse", mr: "पती/पत्नी", hi: "पति/पत्नी" },
  wife: { en: "Wife", mr: "पत्नी", hi: "पत्नी" },
  son: { en: "Son", mr: "मुलगा", hi: "पुत्र" },
  marriedDaughter: { en: "Married daughter", mr: "विवाहित मुलगी", hi: "विवाहित पुत्री" },
  brother: { en: "Brother", mr: "भाऊ", hi: "भाई" },
  sister: { en: "Sister", mr: "बहीण", hi: "बहन" },
  father: { en: "Father (predecessor)", mr: "वडील (पूर्वहक्कदार)", hi: "पिता (पूर्वाधिकारी)" },
  grandfather: { en: "Grandfather (predecessor)", mr: "आजोबा (पूर्वहक्कदार)", hi: "दादा (पूर्वाधिकारी)" },
  prevOwner: { en: "Previous owner", mr: "पूर्वीचे मालक", hi: "पूर्व मालिक" },
  firm: { en: "Developer LLP", mr: "विकसक LLP", hi: "डेवलपर LLP" },
  grantee: { en: "Original grantee", mr: "मूळ अनुदानधारक", hi: "मूल अनुदानग्राही" },
} satisfies Record<string, Localized>;

const noClaimSelfAcquired: Localized = {
  en: "No claim — property is self-acquired by purchase. Spousal consent letter still recommended.",
  mr: "हक्क नाही — मालमत्ता खरेदीने स्वकष्टार्जित. तरीही पती/पत्नीचे संमतीपत्र घ्यावे.",
  hi: "कोई दावा नहीं — संपत्ति खरीद से स्व-अर्जित है। फिर भी जीवनसाथी का सहमति पत्र लें।",
};

const PUNE_RING: Localized = { en: "Pune Ring Road (proposed, MSRDC)", mr: "पुणे रिंग रोड (प्रस्तावित, MSRDC)", hi: "पुणे रिंग रोड (प्रस्तावित, MSRDC)" };
const BLR_PRR: Localized = { en: "Peripheral Ring Road (proposed, BDA)", mr: "पेरिफेरल रिंग रोड (प्रस्तावित, BDA)", hi: "पेरिफेरल रिंग रोड (प्रस्तावित, BDA)" };
const BLR_STRR: Localized = { en: "Satellite Town Ring Road (STRR)", mr: "सॅटेलाइट टाउन रिंग रोड (STRR)", hi: "सैटेलाइट टाउन रिंग रोड (STRR)" };
const blueLine = (river: string): Localized => ({
  en: `${river} — blue flood line`,
  mr: `${river} — निळी पूररेषा`,
  hi: `${river} — नीली बाढ़ रेखा`,
});
const rajakaluve = (order: "Primary" | "Secondary" | "Tertiary"): Localized => ({
  en: `Rajakaluve (${order.toLowerCase()} storm-water drain)`,
  mr: `राजकालुवे (${order === "Primary" ? "प्राथमिक" : order === "Secondary" ? "दुय्यम" : "तृतीयक"} पावसाळी नाला)`,
  hi: `राजकालुवे (${order === "Primary" ? "प्राथमिक" : order === "Secondary" ? "द्वितीयक" : "तृतीयक"} बरसाती नाला)`,
});
const RMP_BUFFER = { Primary: 50, Secondary: 25, Tertiary: 15 } as const;

const PMRDA_DP = "PMRDA Draft Development Plan GIS layer (indicative)";
const WRD_FLOOD = "Water Resources Dept. flood-line survey (indicative)";
const BDA_RMP = "BDA Revised Master Plan 2015 zoning regulations (indicative)";
const ROAD_BUFFER = 60; // half right-of-way + building line, metres

const L = (en: string, mr: string, hi: string): Localized => ({ en, mr, hi });

export const PLOT_INTEL: Record<string, RawIntel> = {
  "MH-PUN-HAV-WAGHOLI-1123-2": {
    familyTree: [
      { id: "dk", name: "Late Dnyanoba Kale", relation: rel.prevOwner, status: "DECEASED", evidence: "Ferfar 6120 (1994)" },
      { id: "vk", name: "Vasant Dnyanoba Kale", relation: rel.son, parentId: "dk", status: "VERIFIED", evidence: "Partition Doc 4410/2009; sold via Doc 2271/2016" },
      { id: "pk", name: "Prakash Dnyanoba Kale", relation: rel.son, parentId: "dk", status: "VERIFIED", evidence: "Registered partition Doc 4410/2009" },
      { id: "sk", name: "Sunil Dnyanoba Kale", relation: rel.son, parentId: "dk", status: "VERIFIED", evidence: "Registered partition Doc 4410/2009" },
      { id: "sp", name: "Suresh Ramchandra Pawar", relation: rel.owner, status: "ON_RECORD", share: "1/1", evidence: "Ferfar 18734 · Doc 2271/2016" },
      { id: "mp", name: "Meena Suresh Pawar", relation: rel.wife, spouseOf: "sp", status: "VERIFIED", note: noClaimSelfAcquired },
    ],
    encroachments: [],
    reliefM: 0.6,
    hazards: [
      { id: "RING_ROAD", name: PUNE_RING, distanceM: 3200, bufferM: ROAD_BUFFER, bearingDeg: 55, source: PMRDA_DP, note: L("Alignment well clear of the plot.", "आखणी भूखंडापासून दूर आहे.", "संरेखण भूखंड से काफ़ी दूर है।") },
      { id: "FLOOD", name: blueLine("Wagholi nala"), distanceM: 420, bufferM: 25, bearingDeg: 200, source: WRD_FLOOD, note: L("Outside the blue line; no construction restriction.", "निळ्या रेषेबाहेर; बांधकाम निर्बंध नाही.", "नीली रेखा के बाहर; निर्माण प्रतिबंध नहीं।") },
    ],
    appreciation: {
      score: 78,
      drivers: [L("Inside PMC limits — municipal roads & water", "PMC हद्दीत — महापालिका रस्ते व पाणी", "PMC सीमा में — नगर निगम सड़क व पानी"), L("Proposed Ramwadi–Wagholi metro extension", "प्रस्तावित रामवाडी–वाघोली मेट्रो विस्तार", "प्रस्तावित रामवाड़ी–वाघोली मेट्रो विस्तार")],
      drags: [L("Nagar Road congestion", "नगर रोड वाहतूक कोंडी", "नगर रोड पर भीड़")],
    },
  },
  "MH-PUN-MUL-HINJEWADI-245": {
    familyTree: [
      { id: "bs", name: "Late Bapu Sakhare", relation: rel.grandfather, status: "DECEASED", evidence: "Ferfar 2214 (1989)" },
      { id: "ss", name: "Late Shantaram Bapu Sakhare", relation: rel.father, parentId: "bs", status: "DECEASED", share: "1/2", evidence: "Died 2025 · heirship Ferfar 9921 pending", note: L("His 1/2 share devolves on all Class-I heirs equally, including married daughters.", "त्यांचा १/२ हिस्सा विवाहित मुलींसह सर्व वर्ग-१ वारसांना समान मिळतो.", "उनका 1/2 हिस्सा विवाहित पुत्रियों सहित सभी वर्ग-1 वारिसों को बराबर मिलता है।") },
      { id: "ls", name: "Lata Shantaram Sakhare", relation: rel.wife, spouseOf: "ss", status: "ON_RECORD", share: "1/4", evidence: "Ferfar 4410" },
      { id: "gs", name: "Ganesh Shantaram Sakhare", relation: rel.son, parentId: "ss", status: "ON_RECORD", share: "1/4", evidence: "Ferfar 4410" },
      { id: "sup", name: "Sunita Ganesh Patil (née Sakhare)", relation: rel.marriedDaughter, parentId: "ss", status: "MISSING_RELEASE", evidence: "Not on 7/12 · no Hakka Sod Patra", note: L("Must join the sale deed or execute a registered release deed (Hakka Sod Patra).", "विक्री खतात सामील व्हावे किंवा नोंदणीकृत हक्कसोड पत्र करावे.", "बिक्री विलेख में शामिल हों या पंजीकृत हक्कसोड पत्र दें।") },
      { id: "rj", name: "Rekha Vilas Jadhav (née Sakhare)", relation: rel.marriedDaughter, parentId: "ss", status: "MISSING_RELEASE", evidence: "Not on 7/12 · no Hakka Sod Patra", note: L("Must join the sale deed or execute a registered release deed (Hakka Sod Patra).", "विक्री खतात सामील व्हावे किंवा नोंदणीकृत हक्कसोड पत्र करावे.", "बिक्री विलेख में शामिल हों या पंजीकृत हक्कसोड पत्र दें।") },
    ],
    encroachments: [],
    reliefM: 3.5,
    hazards: [
      { id: "RING_ROAD", name: PUNE_RING, distanceM: 1400, bufferM: ROAD_BUFFER, bearingDeg: 250, source: PMRDA_DP, note: L("Outside the corridor; expect better connectivity once built.", "मार्गिकेबाहेर; रस्ता झाल्यावर दळणवळण सुधारेल.", "कॉरिडोर के बाहर; बनने पर कनेक्टिविटी बेहतर होगी।") },
      { id: "FLOOD", name: blueLine("Hinjewadi nala"), distanceM: 180, bufferM: 25, bearingDeg: 120, source: WRD_FLOOD, note: L("Close to the blue line — keep the building footprint on the western half.", "निळ्या रेषेजवळ — बांधकाम पश्चिम भागात ठेवा.", "नीली रेखा के पास — निर्माण पश्चिमी हिस्से में रखें।") },
    ],
    appreciation: {
      score: 84,
      drivers: [L("Rajiv Gandhi Infotech Park employment hub", "राजीव गांधी इन्फोटेक पार्क रोजगार केंद्र", "राजीव गांधी इन्फोटेक पार्क रोज़गार केंद्र"), L("Pune Metro Line 3 (Hinjewadi–Shivajinagar)", "पुणे मेट्रो लाईन ३ (हिंजवडी–शिवाजीनगर)", "पुणे मेट्रो लाइन 3 (हिंजवडी–शिवाजीनगर)")],
      drags: [L("Agricultural — NA conversion needed before building", "शेतजमीन — बांधकामापूर्वी NA आवश्यक", "कृषि भूमि — निर्माण से पहले NA आवश्यक")],
    },
  },
  "MH-PUN-HAV-KADAMWAKVASTI-88-1A": {
    familyTree: [
      { id: "rg", name: "Rohidas Maruti Gaikwad", relation: rel.owner, status: "ON_RECORD", share: "1/1", evidence: "Ferfar 3302 (2012 purchase)" },
      { id: "sg", name: "Sangita Rohidas Gaikwad", relation: rel.wife, spouseOf: "rg", status: "VERIFIED", note: noClaimSelfAcquired },
    ],
    encroachments: [{ edge: 2, depthM: 1.65, by: L("Road widening (DP road)", "रस्ता रुंदीकरण (DP रस्ता)", "सड़क चौड़ीकरण (DP सड़क)") }],
    reliefM: 1.2,
    hazards: [
      { id: "RING_ROAD", name: PUNE_RING, distanceM: 450, bufferM: ROAD_BUFFER, bearingDeg: 30, source: PMRDA_DP, note: L("Within 500 m of the corridor — final alignment may shift.", "मार्गिकेपासून ५०० मी आत — अंतिम आखणी बदलू शकते.", "कॉरिडोर से 500 मी के भीतर — अंतिम संरेखण बदल सकता है।") },
      { id: "FLOOD", name: blueLine("Mula-Mutha river"), distanceM: 240, bufferM: 100, bearingDeg: 320, source: WRD_FLOOD, note: L("Between blue and red lines nearby — check the 100-year (red) line.", "जवळ निळी-लाल रेषा — १०० वर्षांची (लाल) रेषा तपासा.", "पास में नीली-लाल रेखा — 100-वर्षीय (लाल) रेखा जाँचें।") },
    ],
    appreciation: { score: 61, drivers: [L("Pune–Solapur highway frontage", "पुणे–सोलापूर महामार्ग", "पुणे–सोलापुर राजमार्ग")], drags: [L("Below Tukde Bandi standard area", "तुकडेबंदी प्रमाणक्षेत्राखाली", "टुकड़ेबंदी मानक क्षेत्र से कम"), L("Flood-line proximity", "पूररेषेजवळ", "बाढ़ रेखा के पास")] },
  },
  "MH-PUN-MAV-KAMSHET-17": {
    familyTree: [
      { id: "dt", name: "Dattatray Kisan Thakar", relation: rel.coOwner, status: "ON_RECORD", share: "1/2", evidence: "Ferfar 812 (Class-II regrant)" },
      { id: "st", name: "Sunanda Dattatray Thakar", relation: rel.wife, spouseOf: "dt", status: "ON_RECORD", share: "1/2", evidence: "Ferfar 812" },
    ],
    encroachments: [{ edge: 1, depthM: 19.7, by: L("Neighbour, Gat 18 (RTS appeal pending)", "शेजारी, गट १८ (RTS अपील प्रलंबित)", "पड़ोसी, गट 18 (RTS अपील लंबित)") }],
    reliefM: 6,
    hazards: [
      { id: "RING_ROAD", name: PUNE_RING, distanceM: 30, bufferM: ROAD_BUFFER, bearingDeg: 90, source: PMRDA_DP, note: L("Alignment corridor touches the plot — acquisition likely.", "आखणी भूखंडाला स्पर्श करते — संपादनाची शक्यता.", "संरेखण भूखंड को छूता है — अधिग्रहण संभव।") },
      { id: "FLOOD", name: blueLine("Indrayani river"), distanceM: 900, bufferM: 100, bearingDeg: 180, source: WRD_FLOOD, note: L("Clear of flood lines.", "पूररेषांपासून दूर.", "बाढ़ रेखाओं से दूर।") },
    ],
    appreciation: { score: 55, drivers: [L("Mumbai–Pune Expressway access", "मुंबई–पुणे द्रुतगती मार्ग", "मुंबई–पुणे एक्सप्रेसवे")], drags: [L("Class-II tenure — Collector permission", "वर्ग-२ — जिल्हाधिकारी परवानगी", "वर्ग-2 — कलेक्टर अनुमति"), L("Boundary dispute", "हद्द वाद", "सीमा विवाद")] },
  },
  "MH-PUN-MAV-TALEGAON-302-4": {
    familyTree: [
      { id: "dab", name: "Dabhade family (7 co-owners)", relation: rel.prevOwner, status: "VERIFIED", evidence: "All 7 executed Doc 8812/2023, Maval" },
      { id: "llp", name: "Shree Ganesh Landmarks LLP", relation: rel.firm, status: "ENTITY", share: "1/1", evidence: "Ferfar 20455 · partner Amit Joshi", note: L("Check the LLP resolution authorising the signatory partner.", "सही करणाऱ्या भागीदाराला अधिकृत करणारा LLP ठराव तपासा.", "हस्ताक्षरकर्ता भागीदार को अधिकृत करने वाला LLP प्रस्ताव जाँचें।") },
    ],
    encroachments: [],
    reliefM: 1,
    hazards: [
      { id: "RING_ROAD", name: PUNE_RING, distanceM: 2600, bufferM: ROAD_BUFFER, bearingDeg: 140, source: PMRDA_DP, note: L("Clear of the corridor.", "मार्गिकेपासून दूर.", "कॉरिडोर से दूर।") },
      { id: "FLOOD", name: blueLine("Indrayani river"), distanceM: 1200, bufferM: 100, bearingDeg: 10, source: WRD_FLOOD, note: L("Clear of flood lines.", "पूररेषांपासून दूर.", "बाढ़ रेखाओं से दूर।") },
    ],
    appreciation: { score: 72, drivers: [L("Talegaon MIDC & auto cluster", "तळेगाव MIDC व वाहन उद्योग", "तलेगांव MIDC व ऑटो क्लस्टर"), L("MahaRERA-registered layout", "MahaRERA नोंदणीकृत लेआउट", "MahaRERA पंजीकृत लेआउट")], drags: [L("Sub-plot not yet on Bhu-Naksha", "उपभूखंड अद्याप भू-नकाशावर नाही", "उप-भूखंड अभी भू-नक्शा पर नहीं")] },
  },
  "KA-BLR-ANE-CHANDAPURA-45-3": {
    familyTree: [
      { id: "nv", name: "Nagaraj Venkataramaiah", relation: rel.owner, status: "ON_RECORD", share: "1/1", evidence: "MR 112/2018-19 (purchase)" },
      { id: "ln", name: "Latha Nagaraj", relation: rel.wife, spouseOf: "nv", status: "VERIFIED", note: noClaimSelfAcquired },
    ],
    encroachments: [],
    reliefM: 0.5,
    hazards: [
      { id: "RING_ROAD", name: BLR_STRR, distanceM: 2800, bufferM: ROAD_BUFFER, bearingDeg: 160, source: BDA_RMP, note: L("Clear of the corridor.", "मार्गिकेपासून दूर.", "कॉरिडोर से दूर।") },
      { id: "FLOOD", name: rajakaluve("Secondary"), distanceM: 140, bufferM: RMP_BUFFER.Secondary, bearingDeg: 280, source: BDA_RMP, note: L("Outside the 25 m buffer, but low-lying — check monsoon water-logging.", "२५ मी बफरबाहेर, पण सखल — पावसाळी पाणी साचणे तपासा.", "25 मी बफ़र के बाहर, पर निचला — मानसून जलभराव जाँचें।") },
    ],
    appreciation: { score: 70, drivers: [L("Electronic City employment belt", "इलेक्ट्रॉनिक सिटी रोजगार पट्टा", "इलेक्ट्रॉनिक सिटी रोज़गार क्षेत्र"), L("A-Khata, approved layout", "ए-खाता, मंजूर लेआउट", "ए-खाता, स्वीकृत लेआउट")], drags: [L("Hosur Road congestion", "होसूर रोड कोंडी", "होसूर रोड पर भीड़")] },
  },
  "KA-BLR-BEE-VARTHUR-112-2": {
    familyTree: [
      { id: "mu", name: "Late Muniyappa", relation: rel.father, status: "DECEASED", evidence: "MR 88/2004-05 (inheritance)" },
      { id: "cm", name: "Chikkamuniyappa", relation: rel.owner, parentId: "mu", status: "ON_RECORD", share: "1/1", evidence: "MR 88/2004-05 · GPA to Ravi Kumar S.", note: L("Sells through a GPA holder — GPA sales do not pass title.", "GPA धारकामार्फत विक्री — GPA विक्रीने मालकी जात नाही.", "GPA धारक के ज़रिए बिक्री — GPA बिक्री से स्वामित्व नहीं जाता।") },
      { id: "nm", name: "Narayanappa", relation: rel.brother, parentId: "mu", status: "MISSING_RELEASE", evidence: "Plaintiff, O.S. 4417/2023", note: L("Claims a share by partition suit — no release on record.", "वाटप दाव्याद्वारे हिश्श्याचा दावा — सोडपत्र नाही.", "बँटवारा वाद से हिस्से का दावा — कोई त्याग पत्र नहीं।") },
      { id: "lm", name: "Lakshmamma", relation: rel.sister, parentId: "mu", status: "MISSING_RELEASE", evidence: "Plaintiff, O.S. 4417/2023", note: L("Claims a share by partition suit — no release on record.", "वाटप दाव्याद्वारे हिश्श्याचा दावा — सोडपत्र नाही.", "बँटवारा वाद से हिस्से का दावा — कोई त्याग पत्र नहीं।") },
    ],
    encroachments: [{ edge: 1, depthM: 0.73, by: L("Adjoining site's compound wall", "शेजारील साइटची कुंपण भिंत", "पड़ोसी साइट की चारदीवारी") }],
    reliefM: 0.8,
    hazards: [
      { id: "RING_ROAD", name: BLR_PRR, distanceM: 1600, bufferM: ROAD_BUFFER, bearingDeg: 20, source: BDA_RMP, note: L("Clear of the corridor.", "मार्गिकेपासून दूर.", "कॉरिडोर से दूर।") },
      { id: "FLOOD", name: rajakaluve("Primary"), distanceM: 35, bufferM: RMP_BUFFER.Primary, bearingDeg: 230, source: BDA_RMP, note: L("Inside the 50 m no-build buffer of a primary drain.", "प्राथमिक नाल्याच्या ५० मी बांधकाम-निषिद्ध बफरमध्ये.", "प्राथमिक नाले के 50 मी निर्माण-निषेध बफ़र के भीतर।") },
    ],
    appreciation: { score: 58, drivers: [L("Whitefield–Sarjapur IT corridor", "व्हाइटफील्ड–सर्जापूर IT पट्टा", "व्हाइटफ़ील्ड–सरजापुर IT कॉरिडोर")], drags: [L("Varthur lake catchment — flood-prone", "वरथूर तलाव पाणलोट — पूरप्रवण", "वरथूर झील जलग्रहण — बाढ़-प्रवण"), L("Revenue site, B-Khata", "रेव्हेन्यू साइट, बी-खाता", "रेवेन्यू साइट, बी-खाता")] },
  },
  "KA-BLR-DEV-KUNDANA-78": {
    familyTree: [
      { id: "hn", name: "Hanumanthaiah", relation: rel.grantee, status: "ON_RECORD", share: "1/1", evidence: "MR 19/1981-82 (Darkhast grant)", note: L("Granted land under PTCL — heirs inherit the same restriction.", "PTCL अंतर्गत अनुदान — वारसांनाही तोच निर्बंध.", "PTCL के तहत अनुदान — वारिसों पर भी वही प्रतिबंध।") },
      { id: "rh", name: "Ramaiah H.", relation: rel.son, parentId: "hn", status: "VERIFIED", note: L("Would inherit subject to PTCL; cannot cure the bar by joining the sale.", "PTCL अधीन वारसा; विक्रीत सामील होऊन निर्बंध दूर होत नाही.", "PTCL के अधीन उत्तराधिकार; बिक्री में शामिल होकर प्रतिबंध नहीं हटता।") },
    ],
    encroachments: [],
    reliefM: 2.5,
    hazards: [
      { id: "RING_ROAD", name: BLR_STRR, distanceM: 800, bufferM: ROAD_BUFFER, bearingDeg: 300, source: BDA_RMP, note: L("Clear of the corridor.", "मार्गिकेपासून दूर.", "कॉरिडोर से दूर।") },
      { id: "FLOOD", name: rajakaluve("Tertiary"), distanceM: 600, bufferM: RMP_BUFFER.Tertiary, bearingDeg: 75, source: BDA_RMP, note: L("Clear of drain buffers.", "नाला बफरपासून दूर.", "नाला बफ़र से दूर।") },
    ],
    appreciation: { score: 74, drivers: [L("Kempegowda International Airport proximity", "केम्पेगौडा आंतरराष्ट्रीय विमानतळाजवळ", "केम्पेगौड़ा अंतरराष्ट्रीय हवाई अड्डे के पास")], drags: [L("PTCL bar — not legally saleable", "PTCL निर्बंध — कायदेशीर विक्री अशक्य", "PTCL प्रतिबंध — कानूनी बिक्री असंभव")] },
  },
  "KA-BLR-YEL-JAKKUR-21-4": {
    familyTree: [
      { id: "rgk", name: "Ramesh Gowda K.", relation: rel.coOwner, status: "ON_RECORD", share: "1/2", evidence: "MR 204/2012-13" },
      { id: "sr", name: "Sowmya Ramesh", relation: rel.wife, spouseOf: "rgk", status: "ON_RECORD", share: "1/2", evidence: "MR 204/2012-13" },
    ],
    encroachments: [],
    reliefM: 2,
    hazards: [
      { id: "RING_ROAD", name: BLR_PRR, distanceM: 220, bufferM: ROAD_BUFFER, bearingDeg: 10, source: BDA_RMP, note: L("Within 500 m of the corridor — monitor final notification.", "मार्गिकेपासून ५०० मी आत — अंतिम अधिसूचना पाहा.", "कॉरिडोर से 500 मी के भीतर — अंतिम अधिसूचना देखें।") },
      { id: "FLOOD", name: rajakaluve("Primary"), distanceM: 90, bufferM: RMP_BUFFER.Primary, bearingDeg: 200, source: BDA_RMP, note: L("Outside the 50 m buffer of the Jakkur lake drain.", "जक्कूर तलाव नाल्याच्या ५० मी बफरबाहेर.", "जक्कुर झील नाले के 50 मी बफ़र के बाहर।") },
    ],
    appreciation: { score: 81, drivers: [L("Hebbal–Airport corridor", "हेब्बाळ–विमानतळ पट्टा", "हेब्बाल–एयरपोर्ट कॉरिडोर"), L("Namma Metro Blue Line (airport) nearby", "नम्मा मेट्रो ब्लू लाईन जवळ", "नम्मा मेट्रो ब्लू लाइन पास")], drags: [L("Bank mortgage to be closed", "बँक तारण बंद करणे बाकी", "बैंक बंधक बंद करना बाकी")] },
  },
};
