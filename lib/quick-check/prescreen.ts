/**
 * 60-second Buyer & Plot Risk Pre-Screener: six questions a buyer can answer
 * before paying a token, scored 0–100 (higher = riskier), plus the documents
 * to demand from the seller. Pure functions so the scoring is unit-testable.
 */
import type { Localized } from "@/lib/types/domain";

export type Answer = "yes" | "no" | "unsure";
export type QuestionId = "title" | "ownership" | "na" | "road" | "ror" | "token";

export interface PreScreenQuestion {
  id: QuestionId;
  /** The answer that carries the risk. */
  risky: "yes" | "no";
  weight: number;
  text: Localized;
  help: Localized;
}

/** `{ror}` is replaced with the state's Record-of-Rights name (7/12, RTC, Khatauni…). */
export const QUESTIONS: PreScreenQuestion[] = [
  {
    id: "title",
    risky: "no",
    weight: 25,
    text: { en: "Can the seller show every sale deed in the title chain for the last 30 years?", mr: "विक्रेता गेल्या ३० वर्षांतील प्रत्येक खरेदीखत दाखवू शकतो का?", hi: "क्या विक्रेता पिछले 30 वर्षों के हर बैनामे (सेल डीड) को दिखा सकता है?" },
    help: { en: "A broken chain is the most common reason titles fail.", mr: "तुटलेली साखळी हे मालकी हक्क अयशस्वी होण्याचे सर्वात सामान्य कारण आहे.", hi: "टूटी हुई श्रृंखला टाइटल विफल होने का सबसे आम कारण है।" },
  },
  {
    id: "ownership",
    risky: "yes",
    weight: 20,
    text: { en: "Is the land jointly owned, ancestral or held by a family (HUF)?", mr: "जमीन संयुक्त, वडिलोपार्जित किंवा कुटुंबाच्या (HUF) मालकीची आहे का?", hi: "क्या ज़मीन संयुक्त, पैतृक या परिवार (HUF) के स्वामित्व में है?" },
    help: { en: "Every co-owner and legal heir must sign, or the sale can be challenged.", mr: "प्रत्येक सहमालक आणि कायदेशीर वारसाची सही आवश्यक आहे, अन्यथा व्यवहाराला आव्हान दिले जाऊ शकते.", hi: "हर सह-मालिक और कानूनी वारिस के हस्ताक्षर ज़रूरी हैं, वरना बिक्री को चुनौती दी जा सकती है।" },
  },
  {
    id: "na",
    risky: "no",
    weight: 15,
    text: { en: "Is it already converted to non-agricultural (NA) use, or bought for farming only?", mr: "जमीन आधीच अकृषिक (NA) झाली आहे का, किंवा फक्त शेतीसाठी घेत आहात?", hi: "क्या ज़मीन पहले से गैर-कृषि (NA) में बदली है, या केवल खेती के लिए ले रहे हैं?" },
    help: { en: "Building on unconverted farmland is illegal; some states also bar non-farmers.", mr: "रूपांतर न झालेल्या शेतजमिनीवर बांधकाम बेकायदेशीर आहे.", hi: "बिना रूपांतरण वाली कृषि भूमि पर निर्माण अवैध है।" },
  },
  {
    id: "road",
    risky: "no",
    weight: 10,
    text: { en: "Does the plot have legal, recorded road access?", mr: "भूखंडाला कायदेशीर, नोंदणीकृत रस्ता आहे का?", hi: "क्या प्लॉट तक कानूनी, दर्ज रास्ता है?" },
    help: { en: "A track over a neighbour's field is not access. Check the survey map.", mr: "शेजाऱ्याच्या शेतातून जाणारी वाट म्हणजे रस्ता नव्हे. मोजणी नकाशा तपासा.", hi: "पड़ोसी के खेत से गुज़रती पगडंडी रास्ता नहीं है। नक्शा जाँचें।" },
  },
  {
    id: "ror",
    risky: "no",
    weight: 15,
    text: { en: "Has the seller shown a {ror} in their own name, issued in the last 3 months?", mr: "विक्रेत्याने स्वतःच्या नावावरील, गेल्या ३ महिन्यांतील {ror} दाखवला आहे का?", hi: "क्या विक्रेता ने अपने नाम का, पिछले 3 महीनों में जारी {ror} दिखाया है?" },
    help: { en: "Old extracts hide recent mutations, loans and court orders.", mr: "जुने उतारे अलीकडील फेरफार, कर्जे आणि न्यायालयीन आदेश लपवतात.", hi: "पुराने उद्धरण हाल के नामांतरण, ऋण और अदालती आदेश छिपाते हैं।" },
  },
  {
    id: "token",
    risky: "yes",
    weight: 15,
    text: { en: "Have you already paid a token or signed an agreement?", mr: "तुम्ही आधीच टोकन (इसार) दिले आहे किंवा करार केला आहे का?", hi: "क्या आपने पहले ही टोकन (बयाना) दे दिया है या अनुबंध किया है?" },
    help: { en: "Money paid before checks is the hardest to recover.", mr: "तपासणीपूर्वी दिलेले पैसे परत मिळवणे सर्वात कठीण असते.", hi: "जाँच से पहले दिया गया पैसा वापस पाना सबसे कठिन होता है।" },
  },
];

const UNSURE_FACTOR = 0.7;

export function riskScore(answers: Partial<Record<QuestionId, Answer>>): number {
  let s = 0;
  for (const q of QUESTIONS) {
    const a = answers[q.id];
    if (!a) continue;
    if (a === "unsure") s += q.weight * UNSURE_FACTOR;
    else if (a === q.risky) s += q.weight;
  }
  return Math.round(Math.min(100, s));
}

export type RiskBand = "LOW" | "MODERATE" | "HIGH";
export const bandOf = (score: number): RiskBand => (score >= 55 ? "HIGH" : score >= 25 ? "MODERATE" : "LOW");

export interface DocItem {
  id: string;
  text: Localized;
  /** Question that triggered it (absent = always required). */
  because?: QuestionId;
  glossaryId?: string;
}

/**
 * Documents to demand before paying a token. `terms` carries the state's own
 * names for the Record of Rights and the mutation register.
 */
export function documentChecklist(
  answers: Partial<Record<QuestionId, Answer>>,
  terms: { ror: string; mutation: string; rorGlossary?: string; mutationGlossary?: string },
): DocItem[] {
  const flagged = (id: QuestionId) => {
    const q = QUESTIONS.find((x) => x.id === id)!;
    const a = answers[id];
    return a === "unsure" || a === q.risky;
  };
  const out: DocItem[] = [
    { id: "ror", glossaryId: terms.rorGlossary, text: { en: `Certified ${terms.ror} extract (issued in the last 30 days)`, mr: `प्रमाणित ${terms.ror} उतारा (गेल्या ३० दिवसांतील)`, hi: `प्रमाणित ${terms.ror} उद्धरण (पिछले 30 दिनों का)` } },
    { id: "mutation", glossaryId: terms.mutationGlossary, text: { en: `All ${terms.mutation} entries behind the current owner's name`, mr: `सध्याच्या मालकाच्या नावामागील सर्व ${terms.mutation} नोंदी`, hi: `वर्तमान मालिक के नाम के पीछे की सभी ${terms.mutation} प्रविष्टियाँ` } },
    { id: "ec", glossaryId: "encumbrance-certificate", text: { en: "30-year Encumbrance Certificate (EC) / search report", mr: "३० वर्षांचे बोजा प्रमाणपत्र (EC) / सर्च रिपोर्ट", hi: "30 वर्ष का भार-मुक्ति प्रमाणपत्र (EC) / सर्च रिपोर्ट" } },
    { id: "kyc", text: { en: "Seller's PAN, Aadhaar and latest property-tax / land-revenue receipt", mr: "विक्रेत्याचे PAN, आधार आणि अलीकडील कर / शेतसारा पावती", hi: "विक्रेता का PAN, आधार और ताज़ा संपत्ति-कर / लगान रसीद" } },
  ];
  if (flagged("title"))
    out.push({ id: "chain", because: "title", glossaryId: "chain-of-title", text: { en: "Copies of every earlier sale deed, gift deed, will or partition deed (30 years)", mr: "मागील सर्व खरेदीखत, बक्षीसपत्र, मृत्युपत्र किंवा वाटणीपत्रांच्या प्रती (३० वर्षे)", hi: "पिछले सभी बैनामे, दान-पत्र, वसीयत या बँटवारा-पत्र की प्रतियाँ (30 वर्ष)" } });
  if (flagged("ownership")) {
    out.push({ id: "family", because: "ownership", text: { en: "Family tree / legal-heir certificate covering every living heir", mr: "सर्व हयात वारसांचा समावेश असलेले वंशावळ / वारस प्रमाणपत्र", hi: "सभी जीवित वारिसों सहित वंशावली / उत्तराधिकार प्रमाणपत्र" } });
    out.push({ id: "noc", because: "ownership", glossaryId: "hakka-sod-patra", text: { en: "Signed consent / release deed (NOC) from every co-owner and heir", mr: "प्रत्येक सहमालक व वारसाचे सही केलेले संमतीपत्र / हक्कसोडपत्र", hi: "हर सह-मालिक और वारिस से हस्ताक्षरित सहमति / त्याग-पत्र (NOC)" } });
  }
  if (flagged("na")) {
    out.push({ id: "na-order", because: "na", glossaryId: "na-conversion", text: { en: "NA conversion order (or proof you are eligible to buy farmland in this state)", mr: "अकृषिक (NA) आदेश (किंवा या राज्यात शेतजमीन घेण्याच्या पात्रतेचा पुरावा)", hi: "NA रूपांतरण आदेश (या इस राज्य में कृषि भूमि खरीदने की पात्रता का प्रमाण)" } });
    out.push({ id: "zone", because: "na", text: { en: "Zone certificate from the planning authority (land-use as per master plan)", mr: "नियोजन प्राधिकरणाचे झोन दाखला (विकास आराखड्यानुसार वापर)", hi: "योजना प्राधिकरण से ज़ोन प्रमाणपत्र (मास्टर प्लान के अनुसार भूमि उपयोग)" } });
  }
  if (flagged("road"))
    out.push({ id: "access", because: "road", glossaryId: "mojani", text: { en: "Official survey / measurement map showing the access road, or a registered right-of-way deed", mr: "रस्ता दाखवणारा अधिकृत मोजणी नकाशा, किंवा नोंदणीकृत वहिवाट हक्क दस्त", hi: "रास्ता दिखाने वाला आधिकारिक नाप-नक्शा, या पंजीकृत रास्ते के अधिकार का दस्तावेज़" } });
  if (flagged("ror"))
    out.push({ id: "ror-fresh", because: "ror", text: { en: `A fresh ${terms.ror} pulled by you or your advocate, not handed over by the seller`, mr: `विक्रेत्याने दिलेला नव्हे, तर तुम्ही किंवा वकिलांनी काढलेला नवीन ${terms.ror}`, hi: `विक्रेता द्वारा दिया नहीं, बल्कि आपके या आपके वकील द्वारा निकाला गया नया ${terms.ror}` } });
  if (flagged("token"))
    out.push({ id: "refund", because: "token", text: { en: "Written refund clause for the token if the title fails, or move it into milestone escrow", mr: "टायटल अयशस्वी झाल्यास टोकन परत करण्याचे लेखी कलम, किंवा टोकन एस्क्रोमध्ये ठेवा", hi: "टाइटल विफल होने पर टोकन वापसी का लिखित क्लॉज़, या टोकन को एस्क्रो में रखें" } });
  return out;
}
