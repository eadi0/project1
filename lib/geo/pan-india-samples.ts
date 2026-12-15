/**
 * Pan-India sample parcels for the Land Map — one verified and one flagged plot
 * in each of six growth corridors beyond the Pune / Bengaluru launch hubs.
 *
 * These are SAMPLE records for demonstrating the map (no owner data, no ULPIN):
 * the survey numbers, areas and findings are illustrative, and the drawer says
 * so. Location codes are real LGD codes so "Check State Rules" and
 * "Run Plot Lookup" open on the right State / District.
 */
import type { LandClass, Localized, Verdict } from "@/lib/types/domain";
import type { LngLat } from "./projection";

export interface PanIndiaSample {
  id: string;
  /** Two-letter state tag used across the app ("HR", "UP", …). */
  stateCode: string;
  lgdState: number;
  lgdDistrict: number;
  city: string;
  district: string;
  /** Tehsil / Mandal / Taluk, in the state's own term. */
  taluka: string;
  village: string;
  survey: string;
  center: LngLat;
  areaSqm: number;
  /** Plot rotation, degrees. */
  rot: number;
  landClass: LandClass;
  status: Verdict;
  headline: Localized;
  alerts: { label: Localized; verdict: Verdict }[];
  note: Localized;
}

const L = (en: string, mr: string, hi: string): Localized => ({ en, mr, hi });

export const PAN_INDIA_SAMPLES: PanIndiaSample[] = [
  /* ── Gurugram, Haryana — Jamabandi / Khasra-Killa ── */
  {
    id: "HR-GGM-SOH-BHONDSI-34-12",
    stateCode: "HR", lgdState: 6, lgdDistrict: 62, city: "Gurugram", district: "Gurugram", taluka: "Sohna Tehsil", village: "Bhondsi",
    survey: "Rect. 34 // Killa 12", center: [77.0598, 28.3352], areaSqm: 4046.86, rot: 6, landClass: "NA_RESIDENTIAL", status: "CLEAR",
    headline: L("Jamabandi & Intkal match · CLU granted", "जमाबंदी व इंतकाल जुळतात · CLU मंजूर", "जमाबंदी व इंतकाल मेल खाते · CLU स्वीकृत"),
    alerts: [{ label: L("CLU (DTCP) on record", "CLU (DTCP) नोंद", "CLU (DTCP) दर्ज"), verdict: "CLEAR" }],
    note: L("Seller's share in the Jamabandi (Fard) equals the area offered; Intkal sanctioned.", "जमाबंदीतील विक्रेत्याचा हिस्सा देऊ केलेल्या क्षेत्राइतका; इंतकाल मंजूर.", "जमाबंदी (फ़र्द) में विक्रेता का हिस्सा प्रस्तावित क्षेत्र के बराबर; इंतकाल स्वीकृत।"),
  },
  {
    id: "HR-GGM-GGN-SIKANDERPUR-17-8",
    stateCode: "HR", lgdState: 6, lgdDistrict: 62, city: "Gurugram", district: "Gurugram", taluka: "Gurgaon Tehsil", village: "Sikanderpur Ghosi",
    survey: "Rect. 17 // Killa 8", center: [77.0952, 28.4818], areaSqm: 2023.43, rot: -12, landClass: "AGRICULTURAL", status: "RED_FLAG",
    headline: L("Joint khewat · co-sharers not selling", "संयुक्त खेवट · सहहिस्सेदार विक्रीत नाहीत", "संयुक्त खेवट · सह-हिस्सेदार बिक्री में शामिल नहीं"),
    alerts: [
      { label: L("Unpartitioned joint holding", "अविभाजित संयुक्त धारण", "अविभाजित संयुक्त जोत"), verdict: "RED_FLAG" },
      { label: L("No CLU — agricultural", "CLU नाही — शेती", "CLU नहीं — कृषि"), verdict: "NEEDS_ACTION" },
    ],
    note: L("Khewat shows 6 co-sharers; only 2 sign. Ask for a Tatima / partition order first.", "खेवटमध्ये ६ सहहिस्सेदार; फक्त २ सही करतात. आधी ततीमा / वाटणी आदेश मागा.", "खेवट में 6 सह-हिस्सेदार; केवल 2 हस्ताक्षर कर रहे। पहले ततीमा / बँटवारा आदेश माँगें।"),
  },

  /* ── Noida / Greater Noida, Uttar Pradesh — Khatauni / Gata ── */
  {
    id: "UP-GBN-DAD-BISRAKH-412",
    stateCode: "UP", lgdState: 9, lgdDistrict: 144, city: "Noida", district: "Gautam Buddha Nagar", taluka: "Dadri Tehsil", village: "Bisrakh Jalalpur",
    survey: "Gata No. 412", center: [77.4392, 28.5703], areaSqm: 1264.6, rot: 18, landClass: "NA_RESIDENTIAL", status: "NEEDS_ACTION",
    headline: L("Authority-notified village · NOC needed", "प्राधिकरण-अधिसूचित गाव · NOC आवश्यक", "प्राधिकरण-अधिसूचित गाँव · NOC आवश्यक"),
    alerts: [{ label: L("GNIDA acquisition area", "GNIDA संपादन क्षेत्र", "GNIDA अधिग्रहण क्षेत्र"), verdict: "NEEDS_ACTION" }],
    note: L("Khatauni is clean, but the village is notified to the Authority — get its NOC before paying.", "खतौनी स्वच्छ, पण गाव प्राधिकरणाकडे अधिसूचित — पैसे देण्यापूर्वी NOC घ्या.", "खतौनी साफ़ है, पर गाँव प्राधिकरण को अधिसूचित है — भुगतान से पहले NOC लें।"),
  },
  {
    id: "UP-GBN-JEW-RAMBAS-88",
    stateCode: "UP", lgdState: 9, lgdDistrict: 144, city: "Noida", district: "Gautam Buddha Nagar", taluka: "Jewar Tehsil", village: "Rambas",
    survey: "Gata No. 88", center: [77.5583, 28.1442], areaSqm: 5058.6, rot: -4, landClass: "AGRICULTURAL", status: "RED_FLAG",
    headline: L("Section 143 not done · YEIDA acquisition", "कलम १४३ झाले नाही · YEIDA संपादन", "धारा 143 नहीं हुई · YEIDA अधिग्रहण"),
    alerts: [
      { label: L("Under acquisition (airport zone)", "संपादनाखाली (विमानतळ क्षेत्र)", "अधिग्रहणाधीन (एयरपोर्ट क्षेत्र)"), verdict: "RED_FLAG" },
      { label: L("Agricultural — no Sec. 80 declaration", "शेती — कलम ८० घोषणा नाही", "कृषि — धारा 80 घोषणा नहीं"), verdict: "NEEDS_ACTION" },
    ],
    note: L("Plot sits inside a notified acquisition block; sale deeds here are routinely voided.", "भूखंड अधिसूचित संपादन क्षेत्रात; येथे विक्रीखत रद्द होतात.", "प्लॉट अधिसूचित अधिग्रहण खंड में है; यहाँ बैनामे प्रायः शून्य होते हैं।"),
  },

  /* ── Hyderabad, Telangana — Pahani / Bhu Bharati ── */
  {
    id: "TS-RR-SHA-KOTHWALGUDA-239-A",
    stateCode: "TS", lgdState: 36, lgdDistrict: 518, city: "Hyderabad", district: "Ranga Reddy", taluka: "Shamshabad Mandal", village: "Kothwalguda",
    survey: "Sy. No. 239/A", center: [78.3912, 17.2631], areaSqm: 2428.1, rot: 10, landClass: "NA_RESIDENTIAL", status: "CLEAR",
    headline: L("Pattadar matches · HMDA layout approved", "पट्टादार जुळतो · HMDA लेआउट मंजूर", "पट्टादार मेल खाता · HMDA लेआउट स्वीकृत"),
    alerts: [{ label: L("HMDA final layout", "HMDA अंतिम लेआउट", "HMDA अंतिम लेआउट"), verdict: "CLEAR" }],
    note: L("Bhu Bharati Pahani and Pattadar Passbook agree; EC for 30 years is nil.", "भू भारती पहाणी व पट्टादार पासबुक जुळतात; ३० वर्षांचे EC निरंक.", "भू भारती पहाणी और पट्टादार पासबुक मेल खाते; 30 वर्ष का EC शून्य।"),
  },
  {
    id: "TS-RR-GAN-KOKAPET-145",
    stateCode: "TS", lgdState: 36, lgdDistrict: 518, city: "Hyderabad", district: "Ranga Reddy", taluka: "Gandipet Mandal", village: "Kokapet",
    survey: "Sy. No. 145", center: [78.3315, 17.3962], areaSqm: 1011.7, rot: -20, landClass: "NA_COMMERCIAL", status: "RED_FLAG",
    headline: L("Listed as assigned land (Prohibited list)", "नियुक्त जमीन म्हणून सूचीबद्ध (निषिद्ध यादी)", "असाइन्ड भूमि के रूप में दर्ज (निषिद्ध सूची)"),
    alerts: [{ label: L("Sec. 22-A prohibited property", "कलम २२-A निषिद्ध मालमत्ता", "धारा 22-A निषिद्ध संपत्ति"), verdict: "RED_FLAG" }],
    note: L("Survey number appears on the registration-prohibited (22-A) list — the SRO will refuse the deed.", "सर्व्हे क्रमांक नोंदणी-निषिद्ध (२२-A) यादीत — SRO खत नोंदवणार नाही.", "सर्वे नंबर पंजीकरण-निषिद्ध (22-A) सूची में — SRO बैनामा दर्ज नहीं करेगा।"),
  },

  /* ── Chennai, Tamil Nadu — Patta / Chitta ── */
  {
    id: "TN-CGL-TPR-KELAMBAKKAM-128-2B",
    stateCode: "TN", lgdState: 33, lgdDistrict: 730, city: "Chennai", district: "Chengalpattu", taluka: "Tiruporur Taluk", village: "Kelambakkam",
    survey: "S.F. No. 128/2B", center: [80.2205, 12.7868], areaSqm: 2229.7, rot: 14, landClass: "NA_RESIDENTIAL", status: "CLEAR",
    headline: L("Patta in seller's name · DTCP approved", "पट्टा विक्रेत्याच्या नावे · DTCP मंजूर", "पट्टा विक्रेता के नाम · DTCP स्वीकृत"),
    alerts: [{ label: L("DTCP layout approval", "DTCP लेआउट मंजुरी", "DTCP लेआउट स्वीकृति"), verdict: "CLEAR" }],
    note: L("Patta, Chitta and A-Register agree; FMB sketch matches the ground.", "पट्टा, चिट्टा व A-रजिस्टर जुळतात; FMB नकाशा जमिनीशी जुळतो.", "पट्टा, चिट्टा व A-रजिस्टर मेल खाते; FMB स्केच ज़मीन से मेल खाता।"),
  },
  {
    id: "TN-CHN-SHO-SEMMANCHERI-311",
    stateCode: "TN", lgdState: 33, lgdDistrict: 568, city: "Chennai", district: "Chennai", taluka: "Sholinganallur Taluk", village: "Semmancheri",
    survey: "S.F. No. 311", center: [80.2289, 12.8726], areaSqm: 1618.7, rot: -8, landClass: "NA_RESIDENTIAL", status: "RED_FLAG",
    headline: L("Classified Poramboke (water body)", "पोरंबोके वर्गीकृत (जलाशय)", "पोरम्बोके वर्गीकृत (जल निकाय)"),
    alerts: [
      { label: L("Eri poramboke — govt land", "एरी पोरंबोके — सरकारी जमीन", "एरी पोरम्बोके — सरकारी भूमि"), verdict: "RED_FLAG" },
      { label: L("Flood-prone (2015 inundation)", "पूरप्रवण (२०१५)", "बाढ़-प्रवण (2015 जलभराव)"), verdict: "NEEDS_ACTION" },
    ],
    note: L("A-Register classes the survey field as eri (tank) poramboke — not saleable.", "A-रजिस्टरमध्ये हा सर्व्हे एरी पोरंबोके — विक्रीयोग्य नाही.", "A-रजिस्टर में यह सर्वे एरी (तालाब) पोरम्बोके है — बिक्री योग्य नहीं।"),
  },

  /* ── Ahmedabad, Gujarat — 7/12 & 8-A (AnyROR) ── */
  {
    id: "GJ-AHM-DAS-SHELA-211",
    stateCode: "GJ", lgdState: 24, lgdDistrict: 438, city: "Ahmedabad", district: "Ahmedabad", taluka: "Daskroi Taluka", village: "Shela",
    survey: "Block No. 211", center: [72.4719, 23.0008], areaSqm: 1872.0, rot: 4, landClass: "NA_RESIDENTIAL", status: "CLEAR",
    headline: L("NA order on 7/12 · AUDA TP scheme final", "७/१२ वर NA आदेश · AUDA TP योजना अंतिम", "7/12 पर NA आदेश · AUDA TP योजना अंतिम"),
    alerts: [{ label: L("Final Plot allotted (TP-1)", "अंतिम भूखंड (TP-1)", "अंतिम प्लॉट आवंटित (TP-1)"), verdict: "CLEAR" }],
    note: L("Village Form 7/12 and 8-A show the NA conversion entry; Hakk Patrak mutation certified.", "गाव नमुना ७/१२ व ८-अ मध्ये NA नोंद; हक्क पत्रक फेरफार प्रमाणित.", "गाँव फ़ॉर्म 7/12 व 8-A में NA प्रविष्टि; हक्क पत्रक म्यूटेशन प्रमाणित।"),
  },
  {
    id: "GJ-AHM-SAN-BOL-56",
    stateCode: "GJ", lgdState: 24, lgdDistrict: 438, city: "Ahmedabad", district: "Ahmedabad", taluka: "Sanand Taluka", village: "Bol",
    survey: "Survey No. 56", center: [72.3412, 22.9358], areaSqm: 6070.3, rot: -15, landClass: "AGRICULTURAL", status: "NEEDS_ACTION",
    headline: L("New tenure (Navi Sharat) — premium due", "नवी शर्त — प्रीमियम देय", "नवी शर्त (नई शर्त) — प्रीमियम देय"),
    alerts: [{ label: L("Restricted tenure land", "प्रतिबंधित धारण जमीन", "प्रतिबंधित धारणा भूमि"), verdict: "NEEDS_ACTION" }],
    note: L("7/12 carries a 'Navi Sharat' remark: Collector permission and premium are needed before sale.", "७/१२ वर 'नवी शर्त' शेरा: विक्रीपूर्वी जिल्हाधिकारी परवानगी व प्रीमियम आवश्यक.", "7/12 पर 'नवी शर्त' टिप्पणी: बिक्री से पहले कलेक्टर अनुमति व प्रीमियम आवश्यक।"),
  },

  /* ── Jaipur, Rajasthan — Jamabandi / Khasra ── */
  {
    id: "RJ-JPR-SNG-JAGATPURA-1043",
    stateCode: "RJ", lgdState: 8, lgdDistrict: 102, city: "Jaipur", district: "Jaipur", taluka: "Sanganer Tehsil", village: "Jagatpura",
    survey: "Khasra No. 1043", center: [75.8597, 26.8231], areaSqm: 1672.2, rot: 9, landClass: "NA_RESIDENTIAL", status: "CLEAR",
    headline: L("90-A conversion · JDA patta issued", "९०-अ रूपांतरण · JDA पट्टा जारी", "90-ए रूपांतरण · JDA पट्टा जारी"),
    alerts: [{ label: L("JDA lease deed (patta)", "JDA पट्टा", "JDA पट्टा विलेख"), verdict: "CLEAR" }],
    note: L("Jamabandi shows the 90-A conversion; JDA patta and site plan are on record.", "जमाबंदीत ९०-अ रूपांतरण; JDA पट्टा व साइट प्लॅन नोंदीत.", "जमाबंदी में 90-ए रूपांतरण; JDA पट्टा व साइट प्लान दर्ज।"),
  },
  {
    id: "RJ-JPR-SNG-MUHANA-377",
    stateCode: "RJ", lgdState: 8, lgdDistrict: 102, city: "Jaipur", district: "Jaipur", taluka: "Sanganer Tehsil", village: "Muhana",
    survey: "Khasra No. 377", center: [75.7652, 26.7908], areaSqm: 2529.3, rot: -18, landClass: "AGRICULTURAL", status: "RED_FLAG",
    headline: L("Society patta on agricultural khasra", "शेती खसऱ्यावर सोसायटी पट्टा", "कृषि खसरे पर सोसायटी पट्टा"),
    alerts: [
      { label: L("No 90-A conversion", "९०-अ रूपांतरण नाही", "90-ए रूपांतरण नहीं"), verdict: "RED_FLAG" },
      { label: L("Housing-society paper only", "फक्त सोसायटीचा कागद", "केवल हाउसिंग-सोसायटी पत्र"), verdict: "RED_FLAG" },
    ],
    note: L("Khasra is still agricultural in the Jamabandi; a society 'patta' is not a title.", "जमाबंदीत खसरा अजून शेती; सोसायटी 'पट्टा' हा मालकी हक्क नाही.", "जमाबंदी में खसरा अभी कृषि है; सोसायटी 'पट्टा' स्वामित्व नहीं है।"),
  },
];

/** City entries for map search ("Jump to" targets). */
export const PAN_INDIA_CITIES: { name: string; state: string; lgdState: number; center: LngLat; zoom: number; tokens: string[] }[] = [
  { name: "Gurugram", state: "Haryana", lgdState: 6, center: [77.03, 28.43], zoom: 10.5, tokens: ["Gurgaon", "Gurugram"] },
  { name: "Noida", state: "Uttar Pradesh", lgdState: 9, center: [77.45, 28.45], zoom: 9.8, tokens: ["Noida", "Greater Noida", "Jewar"] },
  { name: "Hyderabad", state: "Telangana", lgdState: 36, center: [78.42, 17.36], zoom: 10.5, tokens: ["Hyderabad", "Kokapet", "Shamshabad"] },
  { name: "Chennai", state: "Tamil Nadu", lgdState: 33, center: [80.23, 12.88], zoom: 10.8, tokens: ["Chennai", "Madras", "OMR"] },
  { name: "Ahmedabad", state: "Gujarat", lgdState: 24, center: [72.45, 23.0], zoom: 10.5, tokens: ["Ahmedabad", "Amdavad", "Sanand"] },
  { name: "Jaipur", state: "Rajasthan", lgdState: 8, center: [75.81, 26.84], zoom: 10.8, tokens: ["Jaipur", "Pink City"] },
];
