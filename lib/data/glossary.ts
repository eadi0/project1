import type { Localized } from "@/lib/types/domain";

export interface GlossaryTerm {
  id: string;
  term: Localized;
  /** Also known as — local names, abbreviations. */
  aka?: string;
  /** Rule-pack codes (MH, KA) or short state labels; "ALL" for pan-India terms. */
  states: string[];
  short: Localized;
  detail: Localized;
  buyerTip?: Localized;
}

export const GLOSSARY: GlossaryTerm[] = [
  {
    id: "seven-twelve",
    term: { en: "7/12 Extract (Satbara)", mr: "७/१२ उतारा (सातबारा)", hi: "7/12 उतारा (सातबारा)" },
    aka: "Satbara Utara, Village Form VII & XII",
    states: ["MH"],
    short: {
      en: "Maharashtra's land 'identity card' — shows who owns the land, its area and what it is used for.",
      mr: "महाराष्ट्रातील जमिनीचे 'ओळखपत्र' — मालक कोण, क्षेत्र किती आणि वापर काय हे दाखवते.",
      hi: "महाराष्ट्र में ज़मीन का 'पहचान पत्र' — मालिक कौन है, क्षेत्रफल कितना और उपयोग क्या है।",
    },
    detail: {
      en: "Form VII lists the owner(s), area, tenure class and 'Other Rights' such as bank loans. Form XII records crops. It is a revenue record, not proof of title on its own — it must be read with the sale deeds.",
      mr: "नमुना ७ मध्ये मालक, क्षेत्र, धारणा वर्ग आणि बँक कर्जासारखे 'इतर हक्क' असतात. नमुना १२ मध्ये पिकांची नोंद असते. हा महसूल अभिलेख आहे, केवळ यावरून मालकी सिद्ध होत नाही.",
      hi: "फॉर्म VII में मालिक, क्षेत्रफल, धारणा वर्ग और बैंक ऋण जैसे 'अन्य अधिकार' होते हैं। फॉर्म XII में फसलें। यह राजस्व रिकॉर्ड है, अकेले स्वामित्व का प्रमाण नहीं।",
    },
    buyerTip: {
      en: "Always download the digitally-signed 7/12 yourself — never rely on a photocopy from the seller.",
      mr: "डिजिटल स्वाक्षरी असलेला ७/१२ स्वतः डाउनलोड करा — विक्रेत्याच्या झेरॉक्सवर विसंबू नका.",
      hi: "डिजिटल हस्ताक्षरित 7/12 खुद डाउनलोड करें — विक्रेता की फोटोकॉपी पर भरोसा न करें।",
    },
  },
  {
    id: "ferfar",
    term: { en: "Ferfar (Mutation Entry)", mr: "फेरफार", hi: "फेरफार (म्यूटेशन प्रविष्टि)" },
    aka: "Form 6, Mutation register",
    states: ["MH"],
    short: {
      en: "The register entry that explains every change in the 7/12 — a sale, an inheritance, a loan.",
      mr: "७/१२ मधील प्रत्येक बदलाची (विक्री, वारसा, कर्ज) नोंद म्हणजे फेरफार.",
      hi: "7/12 में हर बदलाव (बिक्री, विरासत, ऋण) की रजिस्टर प्रविष्टि।",
    },
    detail: {
      en: "When land changes hands, the Talathi makes a Ferfar entry, issues a 15-day notice to interested parties, and the Circle Officer then certifies it. Pending or rejected Ferfars are warning signs.",
      mr: "जमिनीचा व्यवहार झाल्यावर तलाठी फेरफार नोंदवतो, १५ दिवसांची नोटीस देतो आणि मंडळ अधिकारी ती प्रमाणित करतात. प्रलंबित किंवा नाकारलेला फेरफार धोक्याची सूचना आहे.",
      hi: "ज़मीन का सौदा होने पर तलाठी फेरफार दर्ज करता है, 15 दिन का नोटिस देता है और सर्कल अधिकारी प्रमाणित करता है। लंबित या अस्वीकृत फेरफार चेतावनी है।",
    },
  },
  {
    id: "mutation",
    term: { en: "Mutation (Khata / MR transfer)", mr: "म्युटेशन (नावे बदल)", hi: "म्यूटेशन (दाखिल-खारिज)" },
    states: ["ALL"],
    short: {
      en: "Updating the government revenue record to show the new owner after a sale or inheritance.",
      mr: "विक्री किंवा वारसानंतर शासकीय नोंदीत नवीन मालकाचे नाव लावणे.",
      hi: "बिक्री या विरासत के बाद सरकारी राजस्व रिकॉर्ड में नए मालिक का नाम दर्ज करना।",
    },
    detail: {
      en: "Registration at the Sub-Registrar transfers ownership; mutation updates the revenue record so that taxes, loans and future sales work smoothly. Buyers must follow up until the mutation is certified.",
      mr: "दुय्यम निबंधकाकडे नोंदणीने मालकी हस्तांतरित होते; म्युटेशनमुळे महसूल नोंद अद्ययावत होते. प्रमाणित होईपर्यंत पाठपुरावा करा.",
      hi: "उप-पंजीयक पर रजिस्ट्री से स्वामित्व बदलता है; म्यूटेशन से राजस्व रिकॉर्ड अपडेट होता है। प्रमाणित होने तक फॉलो-अप करें।",
    },
  },
  {
    id: "ulpin",
    term: { en: "ULPIN (Bhu-Aadhaar)", mr: "ULPIN (भू-आधार)", hi: "ULPIN (भू-आधार)" },
    aka: "Unique Land Parcel Identification Number",
    states: ["ALL"],
    short: {
      en: "A 14-character unique ID for every land parcel in India — like Aadhaar, but for land.",
      mr: "भारतातील प्रत्येक जमिनीच्या तुकड्यासाठी १४-अक्षरी अद्वितीय ओळख क्रमांक — जमिनीचे आधार.",
      hi: "भारत में हर भूखंड के लिए 14-अक्षर की विशिष्ट पहचान — ज़मीन का आधार।",
    },
    detail: {
      en: "ULPIN is generated from the parcel's geo-coordinates under the Digital India Land Records Modernisation Programme. It links the map, the Record of Rights and registration data.",
      mr: "डिजिटल इंडिया भूमी अभिलेख आधुनिकीकरण कार्यक्रमांतर्गत जमिनीच्या भू-निर्देशांकांवरून ULPIN तयार होतो. तो नकाशा, हक्क नोंद आणि नोंदणी जोडतो.",
      hi: "डिजिटल इंडिया भूमि अभिलेख आधुनिकीकरण कार्यक्रम के तहत भूखंड के भू-निर्देशांक से ULPIN बनता है। यह नक्शा, अधिकार अभिलेख और रजिस्ट्री को जोड़ता है।",
    },
  },
  {
    id: "encumbrance-certificate",
    term: { en: "Encumbrance Certificate (EC)", mr: "बोजा प्रमाणपत्र (EC)", hi: "भार प्रमाणपत्र (EC)" },
    aka: "Index-II search (MH), Form 15/16 (KA)",
    states: ["ALL"],
    short: {
      en: "A list of every registered transaction on the property — sales, mortgages, leases — over a period.",
      mr: "ठराविक कालावधीतील मालमत्तेवरील सर्व नोंदणीकृत व्यवहारांची (विक्री, गहाण, भाडेपट्टा) यादी.",
      hi: "एक अवधि में संपत्ति पर हुए सभी पंजीकृत लेन-देन (बिक्री, बंधक, पट्टा) की सूची।",
    },
    detail: {
      en: "A 'Nil EC' means no registered transaction was found. Banks and advocates look for 30 years. In Karnataka it comes from Kaveri (Form 15 = transactions, Form 16 = nil); in Maharashtra from an Index-II search at IGR.",
      mr: "'निल EC' म्हणजे कोणताही नोंदणीकृत व्यवहार आढळला नाही. वकील ३० वर्षे तपासतात. कर्नाटकात कावेरीवरून, महाराष्ट्रात IGR इंडेक्स-II शोधातून मिळते.",
      hi: "'निल EC' का अर्थ है कोई पंजीकृत लेन-देन नहीं मिला। वकील 30 वर्ष देखते हैं। कर्नाटक में कावेरी से, महाराष्ट्र में IGR इंडेक्स-II खोज से।",
    },
  },
  {
    id: "tukde-bandi",
    term: { en: "Tukde Bandi (Fragmentation Act)", mr: "तुकडेबंदी कायदा", hi: "तुकड़ाबंदी कानून" },
    states: ["MH"],
    short: {
      en: "Maharashtra law that stops farmland from being sold in pieces smaller than a minimum 'standard area'.",
      mr: "शेतजमीन किमान 'प्रमाणभूत क्षेत्रा'पेक्षा लहान तुकड्यांत विकण्यास बंदी घालणारा महाराष्ट्र कायदा.",
      hi: "महाराष्ट्र का कानून जो कृषि भूमि को न्यूनतम 'मानक क्षेत्र' से छोटे टुकड़ों में बेचने से रोकता है।",
    },
    detail: {
      en: "Common trap: '1–5 guntha farm plots' sold near cities. Such fragments cannot be registered separately unless the land is in a development zone or the Collector regularises it.",
      mr: "शहरांजवळ विकले जाणारे '१–५ गुंठे शेत प्लॉट' हा सामान्य सापळा आहे. विकास क्षेत्र किंवा जिल्हाधिकारी नियमितीकरणाशिवाय त्यांची स्वतंत्र नोंदणी होत नाही.",
      hi: "शहरों के पास बेचे जाने वाले '1–5 गुंठा फार्म प्लॉट' आम जाल हैं। विकास क्षेत्र या कलेक्टर नियमितीकरण के बिना इनकी अलग रजिस्ट्री नहीं होती।",
    },
  },
  {
    id: "khata",
    term: { en: "A-Khata / B-Khata", mr: "A-खाता / B-खाता", hi: "A-खाता / B-खाता" },
    aka: "e-Khata (GBA / BBMP)",
    states: ["KA"],
    short: {
      en: "Bengaluru's municipal property register. A-Khata = fully legal; B-Khata = taxed but not fully approved.",
      mr: "बंगळुरूचे महानगरपालिका मालमत्ता रजिस्टर. A-खाता = पूर्ण कायदेशीर; B-खाता = कर भरला जातो पण पूर्ण मंजुरी नाही.",
      hi: "बेंगलुरु का नगर संपत्ति रजिस्टर। A-खाता = पूरी तरह वैध; B-खाता = कर लिया जाता है पर पूरी स्वीकृति नहीं।",
    },
    detail: {
      en: "B-Khata usually means an unapproved layout, no conversion, or a building violation. You may not get a building plan sanction, trade licence or home loan until it is upgraded to A-Khata.",
      mr: "B-खाता म्हणजे बहुधा मंजूर नसलेला लेआउट, रूपांतरण नाही किंवा बांधकाम उल्लंघन. A-खाता होईपर्यंत नकाशा मंजुरी किंवा गृहकर्ज मिळणे कठीण.",
      hi: "B-खाता का अर्थ अक्सर अस्वीकृत लेआउट, रूपांतरण नहीं, या निर्माण उल्लंघन। A-खाता होने तक नक्शा स्वीकृति या होम लोन कठिन।",
    },
  },
  {
    id: "rtc",
    term: { en: "RTC / Pahani", mr: "RTC / पहाणी", hi: "RTC / पहानी" },
    aka: "Record of Rights, Tenancy and Crops",
    states: ["KA"],
    short: {
      en: "Karnataka's equivalent of the 7/12 — owner, area, land type and loans, from the Bhoomi portal.",
      mr: "कर्नाटकातील ७/१२ समतुल्य — मालक, क्षेत्र, जमिनीचा प्रकार आणि कर्जे (भूमी पोर्टल).",
      hi: "कर्नाटक का 7/12 जैसा रिकॉर्ड — मालिक, क्षेत्र, भूमि प्रकार और ऋण (भूमि पोर्टल)।",
    },
    detail: {
      en: "Column 9 shows the owner, column 11 shows rights of others such as bank charges. If the land is converted, the RTC is closed and the record moves to the municipal Khata.",
      mr: "स्तंभ ९ मध्ये मालक, स्तंभ ११ मध्ये बँक बोजा सारखे इतरांचे हक्क. रूपांतरणानंतर RTC बंद होऊन नोंद खात्यात जाते.",
      hi: "कॉलम 9 में मालिक, कॉलम 11 में बैंक भार जैसे अन्य अधिकार। रूपांतरण के बाद RTC बंद होकर रिकॉर्ड खाते में जाता है।",
    },
  },
  {
    id: "na-conversion",
    term: { en: "NA Conversion (Non-Agricultural)", mr: "बिगरशेती (NA) रूपांतरण", hi: "NA रूपांतरण (गैर-कृषि)" },
    states: ["MH"],
    short: {
      en: "Official permission to use farmland for houses, shops or factories.",
      mr: "शेतजमीन घर, दुकान किंवा कारखान्यासाठी वापरण्याची अधिकृत परवानगी.",
      hi: "कृषि भूमि को घर, दुकान या कारखाने के लिए उपयोग करने की आधिकारिक अनुमति।",
    },
    detail: {
      en: "In Maharashtra, land inside a Development / Regional Plan residential zone gets 'deemed' NA status once conversion tax is paid (MLRC Sec. 42B–42D). Outside such zones, Collector permission is still needed.",
      mr: "महाराष्ट्रात विकास / प्रादेशिक आराखड्यातील निवासी क्षेत्रातील जमिनीला रूपांतरण कर भरल्यावर 'मानीव' NA दर्जा मिळतो. त्याबाहेर जिल्हाधिकारी परवानगी लागते.",
      hi: "महाराष्ट्र में विकास / क्षेत्रीय योजना के आवासीय ज़ोन की भूमि को रूपांतरण कर देने पर 'डीम्ड' NA दर्जा मिलता है। बाहर कलेक्टर की अनुमति चाहिए।",
    },
  },
  {
    id: "dc-conversion",
    term: { en: "DC Conversion", mr: "DC रूपांतरण", hi: "DC रूपांतरण" },
    states: ["KA"],
    short: {
      en: "Karnataka's Deputy Commissioner order converting agricultural land for non-agricultural use.",
      mr: "शेतजमीन बिगरशेती वापरासाठी रूपांतरित करणारा कर्नाटकातील उपायुक्तांचा आदेश.",
      hi: "कृषि भूमि को गैर-कृषि उपयोग के लिए बदलने वाला कर्नाटक के उपायुक्त का आदेश।",
    },
    detail: {
      en: "Granted under Section 95 of the Karnataka Land Revenue Act. Land conforming to the Master Plan qualifies for a simplified, time-bound process.",
      mr: "कर्नाटक जमीन महसूल कायद्याच्या कलम ९५ अंतर्गत दिला जातो. मास्टर प्लॅनशी सुसंगत जमिनीसाठी सोपी प्रक्रिया आहे.",
      hi: "कर्नाटक भूमि राजस्व अधिनियम की धारा 95 के तहत। मास्टर प्लान के अनुरूप भूमि के लिए सरल प्रक्रिया।",
    },
  },
  {
    id: "guntha",
    term: { en: "Guntha / Gunta", mr: "गुंठा", hi: "गुंठा" },
    states: ["MH", "KA"],
    short: {
      en: "Local land unit: 1 guntha = 1,089 sq. ft. (33 × 33 ft); 40 guntha = 1 acre.",
      mr: "स्थानिक जमीन मोजमाप: १ गुंठा = १,०८९ चौ. फूट (३३ × ३३ फूट); ४० गुंठे = १ एकर.",
      hi: "स्थानीय भूमि इकाई: 1 गुंठा = 1,089 वर्ग फुट (33 × 33 फुट); 40 गुंठा = 1 एकड़।",
    },
    detail: {
      en: "Maharashtra's 7/12 writes area in Hectare.Are (e.g. 0.81.00 = 81 are = 2 acres). Karnataka RTCs write Acre-Gunta (e.g. 2-10).",
      mr: "७/१२ मध्ये क्षेत्र हेक्टर.आर मध्ये लिहिले जाते (उदा. ०.८१.०० = ८१ आर = २ एकर). कर्नाटक RTC मध्ये एकर-गुंठा.",
      hi: "7/12 में क्षेत्र हेक्टेयर.आर में (जैसे 0.81.00 = 81 आर = 2 एकड़)। कर्नाटक RTC में एकड़-गुंठा।",
    },
  },
  {
    id: "ready-reckoner",
    term: { en: "Ready Reckoner / Guidance Value", mr: "रेडी रेकनर / मार्गदर्शक मूल्य", hi: "रेडी रेकनर / गाइडेंस वैल्यू (सर्किल रेट)" },
    aka: "Circle rate, ASR",
    states: ["ALL"],
    short: {
      en: "The minimum government value of land in an area. Stamp duty is charged on this or the deal price, whichever is higher.",
      mr: "परिसरातील जमिनीचे किमान शासकीय मूल्य. मुद्रांक शुल्क याच्यावर किंवा व्यवहार किमतीवर (जे जास्त) आकारले जाते.",
      hi: "क्षेत्र में भूमि का न्यूनतम सरकारी मूल्य। स्टांप शुल्क इस पर या सौदे की कीमत पर (जो अधिक हो) लगता है।",
    },
    detail: {
      en: "Called Ready Reckoner (Annual Statement of Rates) in Maharashtra and Guidance Value in Karnataka. If you pay less than it, the seller can also be taxed on the difference.",
      mr: "महाराष्ट्रात रेडी रेकनर (वार्षिक दर विवरणपत्र) आणि कर्नाटकात मार्गदर्शक मूल्य म्हणतात.",
      hi: "महाराष्ट्र में रेडी रेकनर और कर्नाटक में गाइडेंस वैल्यू कहते हैं।",
    },
  },
  {
    id: "sro",
    term: { en: "Sub-Registrar Office (SRO)", mr: "दुय्यम निबंधक कार्यालय", hi: "उप-पंजीयक कार्यालय (SRO)" },
    states: ["ALL"],
    short: {
      en: "The government office where the sale deed is registered and stamp duty is paid.",
      mr: "जिथे खरेदीखत नोंदवले जाते व मुद्रांक शुल्क भरले जाते ते शासकीय कार्यालय.",
      hi: "सरकारी कार्यालय जहाँ बिक्री विलेख पंजीकृत होता है और स्टांप शुल्क भरा जाता है।",
    },
    detail: {
      en: "Buyer, seller and two witnesses appear with ID; biometrics and photos are captured. Every land sale must be registered here.",
      mr: "खरेदीदार, विक्रेता आणि दोन साक्षीदार ओळखपत्रासह हजर राहतात; बायोमेट्रिक व फोटो घेतले जातात.",
      hi: "खरीदार, विक्रेता और दो गवाह पहचान-पत्र के साथ उपस्थित होते हैं; बायोमेट्रिक व फोटो लिए जाते हैं।",
    },
  },
  {
    id: "chain-of-title",
    term: { en: "Chain of Title", mr: "मालकी साखळी", hi: "स्वामित्व श्रृंखला" },
    states: ["ALL"],
    short: {
      en: "The unbroken sequence of owners and documents leading to the current seller — usually checked for 30 years.",
      mr: "सध्याच्या विक्रेत्यापर्यंतच्या मालकांची व दस्तऐवजांची अखंड साखळी — सहसा ३० वर्षे तपासली जाते.",
      hi: "वर्तमान विक्रेता तक मालिकों और दस्तावेज़ों का अटूट क्रम — आमतौर पर 30 वर्ष तक जांचा जाता है।",
    },
    detail: {
      en: "Every link must be a registered document or a certified mutation. A missing link (e.g. an unregistered GPA sale) is a defect.",
      mr: "प्रत्येक दुवा नोंदणीकृत दस्त किंवा प्रमाणित फेरफार असावा. गहाळ दुवा (उदा. नोंदणी नसलेला GPA व्यवहार) हा दोष आहे.",
      hi: "हर कड़ी पंजीकृत दस्तावेज़ या प्रमाणित म्यूटेशन होनी चाहिए। गायब कड़ी (जैसे अपंजीकृत GPA बिक्री) दोष है।",
    },
  },
  {
    id: "bhu-naksha",
    term: { en: "Bhu-Naksha (Cadastral Map)", mr: "भू-नकाशा", hi: "भू-नक्शा" },
    states: ["ALL"],
    short: {
      en: "The official digital map showing each survey number's boundary.",
      mr: "प्रत्येक सर्वे क्रमांकाची हद्द दाखवणारा अधिकृत डिजिटल नकाशा.",
      hi: "हर सर्वे नंबर की सीमा दिखाने वाला आधिकारिक डिजिटल नक्शा।",
    },
    detail: {
      en: "ZameenCheck compares the map area with the Record of Rights area. A large gap may mean encroachment or an incorrect sub-division.",
      mr: "ZameenCheck नकाशातील क्षेत्र आणि हक्क नोंदीतील क्षेत्राची तुलना करते. मोठा फरक म्हणजे अतिक्रमण किंवा चुकीचे विभाजन असू शकते.",
      hi: "ZameenCheck नक्शे और अधिकार अभिलेख के क्षेत्रफल की तुलना करता है। बड़ा अंतर अतिक्रमण या गलत उप-विभाजन हो सकता है।",
    },
  },
  {
    id: "mojani",
    term: { en: "Mojani (Govt. Land Measurement)", mr: "मोजणी", hi: "मोजणी (सरकारी नाप)" },
    aka: "11E sketch / Podi (KA)",
    states: ["MH", "KA"],
    short: {
      en: "Official measurement of land boundaries by the Land Records department.",
      mr: "भूमी अभिलेख विभागाकडून जमिनीच्या हद्दीची अधिकृत मोजणी.",
      hi: "भूमि अभिलेख विभाग द्वारा भूमि सीमाओं का आधिकारिक माप।",
    },
    detail: {
      en: "Book it online (e-Mojani in MH, 11E/podi in KA). Combine it with a private licensed survey to check encroachment before paying.",
      mr: "ऑनलाइन नोंदणी करा (महाराष्ट्रात ई-मोजणी). पैसे देण्यापूर्वी खाजगी सर्वेक्षणासोबत करा.",
      hi: "ऑनलाइन बुक करें (महाराष्ट्र में ई-मोजणी, कर्नाटक में 11E/पोडी)। भुगतान से पहले निजी सर्वे के साथ कराएं।",
    },
  },
  {
    id: "ptcl",
    term: { en: "PTCL Act (Granted SC/ST land)", mr: "PTCL कायदा", hi: "PTCL अधिनियम" },
    states: ["KA"],
    short: {
      en: "Karnataka law that bars the sale of land granted to SC/ST families without Government permission.",
      mr: "अनुसूचित जाती/जमातीला दिलेली जमीन शासन परवानगीशिवाय विकण्यास बंदी घालणारा कर्नाटक कायदा.",
      hi: "SC/ST परिवारों को दी गई भूमि को सरकारी अनुमति के बिना बेचने पर रोक लगाने वाला कर्नाटक कानून।",
    },
    detail: {
      en: "Sales in breach are void and the land can be restored to the original grantee even decades later. Always check the grant history in the RTC and mutation records.",
      mr: "उल्लंघन करून केलेली विक्री शून्य ठरते आणि अनेक दशकांनंतरही जमीन मूळ लाभार्थ्याला परत मिळू शकते.",
      hi: "उल्लंघन में बिक्री शून्य है और दशकों बाद भी भूमि मूल आवंटी को लौटाई जा सकती है।",
    },
  },
  {
    id: "rera",
    term: { en: "RERA Registration", mr: "रेरा नोंदणी", hi: "RERA पंजीकरण" },
    states: ["ALL"],
    short: {
      en: "Mandatory registration of real-estate projects (incl. plotted layouts) with the state RERA authority.",
      mr: "रिअल इस्टेट प्रकल्पांची (प्लॉटिंगसह) राज्य रेरा प्राधिकरणाकडे अनिवार्य नोंदणी.",
      hi: "रियल-एस्टेट प्रोजेक्ट (प्लॉटेड लेआउट सहित) का राज्य RERA प्राधिकरण में अनिवार्य पंजीकरण।",
    },
    detail: {
      en: "Applies when the land exceeds 500 sq. m or the project has more than 8 units/plots. Check the number on MahaRERA or K-RERA before paying a developer.",
      mr: "५०० चौ.मी. पेक्षा जास्त किंवा ८ पेक्षा जास्त युनिट असल्यास लागू. पैसे देण्यापूर्वी महारेरा क्रमांक तपासा.",
      hi: "500 वर्ग मीटर से अधिक या 8 से अधिक यूनिट होने पर लागू। डेवलपर को भुगतान से पहले नंबर जांचें।",
    },
  },
  {
    id: "layout-approval",
    term: { en: "Layout Approval", mr: "लेआउट मंजुरी", hi: "लेआउट स्वीकृति" },
    states: ["ALL"],
    short: {
      en: "Planning authority sanction for dividing land into plots with roads and open spaces.",
      mr: "रस्ते व मोकळ्या जागांसह जमिनीचे प्लॉट पाडण्यास नियोजन प्राधिकरणाची मंजुरी.",
      hi: "सड़कों और खुली जगहों के साथ भूमि को प्लॉटों में बांटने की योजना प्राधिकरण की स्वीकृति।",
    },
    detail: {
      en: "PMC / PCMC / PMRDA in Pune; BDA / BMRDA / local planning authorities in Bengaluru. Without it, building permission and home loans are hard to get.",
      mr: "पुण्यात PMC / PCMC / PMRDA; बंगळुरूमध्ये BDA / BMRDA. त्याशिवाय बांधकाम परवानगी व गृहकर्ज अवघड.",
      hi: "पुणे में PMC / PCMC / PMRDA; बेंगलुरु में BDA / BMRDA। इसके बिना भवन अनुमति और होम लोन कठिन।",
    },
  },
  {
    id: "ecourts",
    term: { en: "e-Courts Litigation Check", mr: "ई-कोर्ट्स खटला तपासणी", hi: "ई-कोर्ट्स मुकदमा जांच" },
    states: ["ALL"],
    short: {
      en: "Searching civil courts, revenue courts and tribunals for any case involving the land or the seller.",
      mr: "जमीन किंवा विक्रेत्याशी संबंधित खटल्यांसाठी दिवाणी व महसूल न्यायालयांचा शोध.",
      hi: "भूमि या विक्रेता से जुड़े मामलों के लिए दीवानी, राजस्व अदालतों की खोज।",
    },
    detail: {
      en: "Covers e-Courts services (district & High Court), revenue courts (Tehsildar, SDO, Collector) and DRT. A pending case binds the buyer (lis pendens).",
      mr: "ई-कोर्ट्स (जिल्हा व उच्च न्यायालय), महसूल न्यायालये (तहसीलदार, उपविभागीय अधिकारी) आणि DRT यांचा समावेश.",
      hi: "ई-कोर्ट्स (ज़िला व उच्च न्यायालय), राजस्व अदालतें (तहसीलदार, SDO) और DRT शामिल।",
    },
  },
  {
    id: "tds-194ia",
    term: { en: "TDS under Section 194-IA", mr: "कलम १९४-IA अंतर्गत TDS", hi: "धारा 194-IA के तहत TDS" },
    states: ["ALL"],
    short: {
      en: "If the property is worth ₹50 lakh or more, the buyer must deduct 1% tax from the seller's payment and deposit it.",
      mr: "मालमत्ता ₹५० लाख किंवा अधिक असल्यास खरेदीदाराने विक्रेत्याच्या रकमेतून १% कर कापून भरावा.",
      hi: "संपत्ति ₹50 लाख या अधिक हो तो खरीदार विक्रेता के भुगतान से 1% कर काटकर जमा करे।",
    },
    detail: {
      en: "Deposit with Form 26QB within 30 days from the end of the month of payment, then give the seller Form 16B. Not an extra cost — it is part of the price withheld for the seller's tax.",
      mr: "देयकाच्या महिन्याच्या शेवटापासून ३० दिवसांत फॉर्म २६QB ने भरा, विक्रेत्याला फॉर्म १६B द्या.",
      hi: "भुगतान के महीने के अंत से 30 दिनों में फॉर्म 26QB से जमा करें, फिर विक्रेता को फॉर्म 16B दें।",
    },
  },
  {
    id: "dpdp",
    term: { en: "DPDP Act 2023", mr: "DPDP कायदा २०२३", hi: "DPDP अधिनियम 2023" },
    aka: "Digital Personal Data Protection Act",
    states: ["ALL"],
    short: {
      en: "India's data-protection law — we need your clear consent before processing your ID or documents.",
      mr: "भारताचा डेटा संरक्षण कायदा — आपले ओळखपत्र किंवा कागदपत्रे वापरण्यापूर्वी स्पष्ट संमती आवश्यक.",
      hi: "भारत का डेटा संरक्षण कानून — आपके पहचान-पत्र या दस्तावेज़ प्रोसेस करने से पहले स्पष्ट सहमति ज़रूरी।",
    },
    detail: {
      en: "You can see what we hold, correct it, withdraw consent or ask for erasure at any time from the Deal Tracker. Data is used only for the purposes you tick.",
      mr: "आपण कधीही माहिती पाहू, दुरुस्त करू, संमती मागे घेऊ किंवा हटवण्यास सांगू शकता.",
      hi: "आप कभी भी जानकारी देख, सुधार, सहमति वापस या मिटाने का अनुरोध कर सकते हैं।",
    },
  },
  {
    id: "empanelled-advocate",
    term: { en: "Empanelled Advocate", mr: "पॅनेलवरील वकील", hi: "पैनल अधिवक्ता" },
    states: ["ALL"],
    short: {
      en: "An independent, Bar Council-enrolled advocate on ZameenCheck's panel who personally signs your title report.",
      mr: "ZameenCheck पॅनेलवरील स्वतंत्र, बार कौन्सिल नोंदणीकृत वकील जो आपला टायटल रिपोर्ट स्वतः स्वाक्षरी करतो.",
      hi: "ZameenCheck पैनल पर स्वतंत्र, बार काउंसिल में नामांकित अधिवक्ता जो आपकी टाइटल रिपोर्ट पर स्वयं हस्ताक्षर करते हैं।",
    },
    detail: {
      en: "ZameenCheck is a technology platform and does not practise law. Legal opinions are given by the advocate in their own name, consistent with Bar Council of India rules.",
      mr: "ZameenCheck हे तंत्रज्ञान व्यासपीठ आहे, वकिली करत नाही. कायदेशीर मत वकील स्वतःच्या नावाने देतात.",
      hi: "ZameenCheck एक तकनीकी मंच है, वकालत नहीं करता। कानूनी राय अधिवक्ता अपने नाम से देते हैं।",
    },
  },
  {
    id: "hakka-sod-patra",
    term: { en: "Hakka Sod Patra (Release Deed)", mr: "हक्कसोड पत्र", hi: "हक्कसोड पत्र (त्याग विलेख)" },
    aka: "Release deed, Relinquishment deed",
    states: ["ALL"],
    short: {
      en: "A registered deed by which an heir or co-owner gives up their share in favour of the others.",
      mr: "नोंदणीकृत दस्त ज्याद्वारे वारस किंवा सहमालक आपला हिस्सा इतरांच्या नावे सोडतो.",
      hi: "पंजीकृत विलेख जिससे वारिस या सह-मालिक अपना हिस्सा दूसरों के पक्ष में छोड़ देता है।",
    },
    detail: {
      en: "Since the 2005 amendment to the Hindu Succession Act, daughters are coparceners with equal rights. If any Class-I heir neither signs the sale deed nor executes a registered release deed, they can later sue to set the sale aside for their share.",
      mr: "२००५ च्या हिंदू वारसा कायदा सुधारणेनंतर मुलींना समान हक्क आहेत. कोणत्याही वर्ग-१ वारसाने विक्रीखतावर सही केली नाही किंवा नोंदणीकृत हक्कसोड पत्र दिले नाही, तर तो/ती नंतर आपल्या हिश्श्यासाठी विक्री रद्द करण्याचा दावा करू शकतो/ते.",
      hi: "2005 के हिंदू उत्तराधिकार संशोधन के बाद बेटियों को समान अधिकार हैं। यदि कोई वर्ग-1 वारिस न बिक्री विलेख पर हस्ताक्षर करे न पंजीकृत त्याग विलेख दे, तो वह बाद में अपने हिस्से के लिए बिक्री रद्द करने का दावा कर सकता है।",
    },
    buyerTip: {
      en: "Insist that every heir in the family tree either signs the sale deed or registers a release deed before you pay the token.",
      mr: "टोकन देण्यापूर्वी वंशवृक्षातील प्रत्येक वारसाने विक्रीखतावर सही करावी किंवा हक्कसोड पत्र नोंदवावे असा आग्रह धरा.",
      hi: "टोकन देने से पहले आग्रह करें कि वंशवृक्ष का हर वारिस बिक्री विलेख पर हस्ताक्षर करे या त्याग विलेख पंजीकृत कराए।",
    },
  },
  {
    id: "rajakaluve",
    term: { en: "Rajakaluve (storm-water drain)", mr: "राजकालुवे (पावसाळी नाला)", hi: "राजकालुवे (बरसाती नाला)" },
    states: ["KA"],
    short: {
      en: "Bengaluru's network of primary, secondary and tertiary storm-water drains linking its lakes.",
      mr: "बंगळुरूच्या तलावांना जोडणारे प्राथमिक, दुय्यम व तृतीयक पावसाळी नाले.",
      hi: "बेंगलुरु की झीलों को जोड़ने वाले प्राथमिक, द्वितीयक व तृतीयक बरसाती नाले।",
    },
    detail: {
      en: "The Revised Master Plan 2015 zoning regulations keep a no-build buffer from the drain edge — 50 m for primary, 25 m for secondary and 15 m for tertiary drains. Plots inside a buffer can face demolition and are hard to finance.",
      mr: "सुधारित बृहत आराखडा २०१५ नुसार नाल्याच्या कडेपासून बांधकाम-निषिद्ध बफर — प्राथमिक ५० मी, दुय्यम २५ मी, तृतीयक १५ मी. बफरमधील भूखंडावर पाडकामाचा धोका असतो.",
      hi: "संशोधित मास्टर प्लान 2015 के अनुसार नाले के किनारे से निर्माण-निषेध बफ़र — प्राथमिक 50 मी, द्वितीयक 25 मी, तृतीयक 15 मी। बफ़र के भीतर भूखंडों पर तोड़फोड़ का जोखिम है।",
    },
  },
  {
    id: "flood-lines",
    term: { en: "Blue & red flood lines", mr: "निळी व लाल पूररेषा", hi: "नीली व लाल बाढ़ रेखा" },
    states: ["MH"],
    short: {
      en: "River flood limits marked by the Water Resources Department: blue = 25-year flood, red = 100-year flood.",
      mr: "जलसंपदा विभागाने आखलेल्या पूरमर्यादा: निळी = २५ वर्षांचा पूर, लाल = १०० वर्षांचा पूर.",
      hi: "जल संसाधन विभाग द्वारा अंकित बाढ़ सीमाएँ: नीली = 25-वर्षीय बाढ़, लाल = 100-वर्षीय बाढ़।",
    },
    detail: {
      en: "Construction is prohibited inside the blue line and restricted between the blue and red lines. Check the latest flood-line map with the planning authority before buying near a river or nala.",
      mr: "निळ्या रेषेच्या आत बांधकाम निषिद्ध आणि निळ्या-लाल रेषेदरम्यान मर्यादित. नदी/नाल्याजवळ खरेदीपूर्वी नियोजन प्राधिकरणाकडे ताजा नकाशा तपासा.",
      hi: "नीली रेखा के भीतर निर्माण निषिद्ध और नीली-लाल के बीच सीमित। नदी/नाले के पास खरीदने से पहले योजना प्राधिकरण से ताज़ा नक्शा जाँचें।",
    },
  },
  {
    id: "akarbandh",
    term: { en: "Akarbandh & Tippan (Survey Sketch)", mr: "आकारबंद व टिप्पण (मोजणी नकाशा)", hi: "आकारबंद व टिप्पण (सर्वे नक्शा)" },
    aka: "Akarband, Tippan, 11E sketch, Dishaank",
    states: ["KA"],
    short: { en: "Karnataka's official survey sketch and area statement for a survey number.", mr: "कर्नाटकातील सर्वे क्रमांकाचा अधिकृत मोजणी नकाशा व क्षेत्र विवरण.", hi: "कर्नाटक में सर्वे नंबर का आधिकारिक सर्वे नक्शा और क्षेत्रफल विवरण।" },
    detail: { en: "The Tippan is the original field sketch with measurements; the Akarbandh records the official area and assessment of each survey number and hissa. A sub-divided plot needs an 11E sketch. If the RTC area differs from the Akarbandh, the boundary or the record is wrong.", mr: "टिप्पण हा मूळ मोजमापांचा नकाशा असतो; आकारबंदमध्ये प्रत्येक सर्वे क्रमांक व हिस्स्याचे अधिकृत क्षेत्र असते. पोटहिस्स्यासाठी 11E नकाशा लागतो. RTC व आकारबंदमधील क्षेत्र वेगळे असल्यास हद्द किंवा नोंद चुकीची आहे.", hi: "टिप्पण मूल माप वाला नक्शा है; आकारबंद में हर सर्वे नंबर और हिस्से का आधिकारिक क्षेत्रफल होता है। उप-विभाजित भूखंड के लिए 11E नक्शा चाहिए। RTC और आकारबंद का क्षेत्रफल अलग हो तो सीमा या रिकॉर्ड गलत है।" },
    buyerTip: { en: "Ask for the Akarbandh and the 11E sketch along with the RTC, and compare the areas before paying a token.", mr: "RTC सोबत आकारबंद व 11E नकाशा मागा आणि इसार देण्यापूर्वी क्षेत्र जुळवा.", hi: "RTC के साथ आकारबंद और 11E नक्शा माँगें और टोकन देने से पहले क्षेत्रफल मिलाएँ।" },
  },
  {
    id: "jamabandi",
    term: { en: "Jamabandi", mr: "जमाबंदी", hi: "जमाबंदी" },
    aka: "Fard, Record of Rights (Punjab, Haryana, Himachal, Rajasthan, Bihar, Assam)",
    states: ["PB", "HR", "HP", "RJ", "BR", "AS", "J&K"],
    short: { en: "The Record of Rights in North India: who owns and who cultivates each khasra.", mr: "उत्तर भारतातील हक्क नोंद: प्रत्येक खसऱ्याचा मालक व कसणारा कोण.", hi: "उत्तर भारत का अधिकार अभिलेख: हर खसरे का मालिक और काश्तकार कौन है।" },
    detail: { en: "Prepared by the Patwari (usually every 4–5 years in Punjab and Haryana), the Jamabandi lists owners, their shares, cultivators and the land revenue for each khasra / killa. A certified copy is called a 'Fard'. Changes in between appear as Intkal (mutation) entries.", mr: "पटवारी जमाबंदी तयार करतो; त्यात प्रत्येक खसरा / किल्ल्याचे मालक, हिस्से, कसणारे व महसूल असतो. प्रमाणित प्रतीला 'फर्द' म्हणतात. मधले बदल इंतकाल (फेरफार) म्हणून येतात.", hi: "पटवारी जमाबंदी बनाता है; इसमें हर खसरा / किला के मालिक, हिस्से, काश्तकार और लगान होता है। प्रमाणित प्रति को 'फर्द' कहते हैं। बीच के बदलाव इंतकाल के रूप में दर्ज होते हैं।" },
    buyerTip: { en: "Match the seller's share in the latest Jamabandi with every Intkal since then.", mr: "नवीनतम जमाबंदीतील विक्रेत्याचा हिस्सा नंतरच्या सर्व इंतकालांशी जुळवा.", hi: "नवीनतम जमाबंदी में विक्रेता का हिस्सा उसके बाद के सभी इंतकाल से मिलाएँ।" },
  },
  {
    id: "intkal",
    term: { en: "Intkal (Mutation)", mr: "इंतकाल (फेरफार)", hi: "इंतकाल (दाखिल-खारिज)" },
    aka: "Inteqal, Mutation register (North India)",
    states: ["PB", "HR", "HP", "J&K"],
    short: { en: "The mutation entry that records a sale or inheritance in the Jamabandi.", mr: "जमाबंदीत विक्री किंवा वारसा नोंदवणारी फेरफार नोंद.", hi: "जमाबंदी में बिक्री या विरासत दर्ज करने वाली म्यूटेशन प्रविष्टि।" },
    detail: { en: "After a registered sale, the Patwari enters an Intkal and the Revenue Officer sanctions it. Until it is sanctioned, the buyer's name does not appear in the next Jamabandi.", mr: "नोंदणीकृत विक्रीनंतर पटवारी इंतकाल नोंदवतो आणि महसूल अधिकारी मंजूर करतो. मंजुरीपर्यंत खरेदीदाराचे नाव पुढील जमाबंदीत येत नाही.", hi: "पंजीकृत बिक्री के बाद पटवारी इंतकाल दर्ज करता है और राजस्व अधिकारी स्वीकृत करता है। स्वीकृति तक खरीदार का नाम अगली जमाबंदी में नहीं आता।" },
    buyerTip: { en: "A pending or rejected Intkal in the seller's chain is a red flag.", mr: "विक्रेत्याच्या साखळीतील प्रलंबित किंवा नाकारलेला इंतकाल धोक्याची सूचना आहे.", hi: "विक्रेता की श्रृंखला में लंबित या अस्वीकृत इंतकाल खतरे का संकेत है।" },
  },
  {
    id: "khatauni",
    term: { en: "Khatauni", mr: "खतौनी", hi: "खतौनी" },
    aka: "Record of Rights (Uttar Pradesh, Uttarakhand, Delhi)",
    states: ["UP", "UK", "DL"],
    short: { en: "The Record of Rights in UP and Uttarakhand, listing every khata and its holders.", mr: "उत्तर प्रदेश व उत्तराखंडमधील हक्क नोंद: प्रत्येक खाते व धारक.", hi: "उत्तर प्रदेश व उत्तराखंड का अधिकार अभिलेख: हर खाता और उसके धारक।" },
    detail: { en: "The Khatauni groups all khasra (gata) numbers held by a person or family under one khata and shows the class of tenure (bhumidhar with transferable rights, etc.). Mutations are recorded through Dakhil-Kharij.", mr: "खतौनीत एका व्यक्ती / कुटुंबाचे सर्व खसरा (गाटा) एका खात्याखाली असतात आणि धारणा वर्ग दाखवला जातो. फेरफार दाखिल-खारिजने नोंदवला जातो.", hi: "खतौनी में एक व्यक्ति / परिवार के सभी खसरा (गाटा) एक खाते में होते हैं और धारणा श्रेणी दिखती है। बदलाव दाखिल-खारिज से दर्ज होते हैं।" },
    buyerTip: { en: "Check that the seller is a 'bhumidhar with transferable rights' and not an asami or patta holder.", mr: "विक्रेता 'हस्तांतरणीय हक्क असलेला भूमिधर' आहे, आसामी किंवा पट्टाधारक नाही, हे तपासा.", hi: "जाँचें कि विक्रेता 'संक्रमणीय अधिकार वाला भूमिधर' है, असामी या पट्टाधारक नहीं।" },
  },
  {
    id: "khatian",
    term: { en: "Khatian (Record of Rights)", mr: "खतियान (हक्क नोंद)", hi: "खतियान (अधिकार अभिलेख)" },
    aka: "Porcha, Register-II (West Bengal, Odisha, Jharkhand, Bihar, Tripura)",
    states: ["WB", "OD", "JH", "BR", "TR"],
    short: { en: "The Record of Rights in eastern India, listing each raiyat's plots (dag) and shares.", mr: "पूर्व भारतातील हक्क नोंद: प्रत्येक रैयताचे भूखंड (दाग) व हिस्से.", hi: "पूर्वी भारत का अधिकार अभिलेख: हर रैयत के भूखंड (दाग) और हिस्से।" },
    detail: { en: "A khatian lists the raiyat, the plots (dag / plot numbers), their classification and shares. In Jharkhand the khatian also shows community status, which decides whether CNT / SPT Act restrictions apply.", mr: "खतियानमध्ये रैयत, भूखंड (दाग क्रमांक), वर्गीकरण व हिस्से असतात. झारखंडमध्ये यात समुदायाची नोंदही असते, ज्यावर CNT / SPT कायद्याचे निर्बंध ठरतात.", hi: "खतियान में रैयत, भूखंड (दाग नंबर), वर्गीकरण और हिस्से होते हैं। झारखंड में इसमें समुदाय की स्थिति भी होती है, जिससे CNT / SPT अधिनियम के प्रतिबंध तय होते हैं।" },
    buyerTip: { en: "Compare the latest (LR) khatian with older survey records to spot changed plot numbers.", mr: "बदललेले भूखंड क्रमांक ओळखण्यासाठी नवीनतम (LR) खतियान जुन्या सर्वे नोंदींशी जुळवा.", hi: "बदले हुए भूखंड नंबर पकड़ने के लिए नवीनतम (LR) खतियान को पुराने सर्वे रिकॉर्ड से मिलाएँ।" },
  },
  {
    id: "patta-chitta",
    term: { en: "Patta & Chitta", mr: "पट्टा व चिट्टा", hi: "पट्टा व चिट्टा" },
    aka: "A-Register, Tamil Nadu / Puducherry Record of Rights",
    states: ["TN", "PY"],
    short: { en: "Tamil Nadu's ownership record (Patta) and land-classification register (Chitta).", mr: "तमिळनाडूची मालकी नोंद (पट्टा) व जमीन वर्गीकरण नोंदवही (चिट्टा).", hi: "तमिलनाडु का स्वामित्व रिकॉर्ड (पट्टा) और भूमि-वर्गीकरण रजिस्टर (चिट्टा)।" },
    detail: { en: "The Patta names the owner of each survey number; the Chitta shows its area and whether it is wet (nanjai) or dry (punjai) land; the A-Register shows the original classification, which reveals poramboke or assigned land. They are now issued together online.", mr: "पट्टा प्रत्येक सर्वे क्रमांकाचा मालक दाखवतो; चिट्टा क्षेत्र व ओली (नंजई) / कोरडी (पुंजई) जमीन दाखवतो; A-रजिस्टर मूळ वर्गीकरण दाखवते.", hi: "पट्टा हर सर्वे नंबर का मालिक दिखाता है; चिट्टा क्षेत्रफल और गीली (नंजई) / सूखी (पुंजई) भूमि दिखाता है; A-रजिस्टर मूल वर्गीकरण दिखाता है।" },
    buyerTip: { en: "Check the A-Register for 'poramboke' or 'assigned' classification before trusting a patta.", mr: "पट्ट्यावर विसंबण्यापूर्वी A-रजिस्टरमध्ये 'पोरंबोके' किंवा 'असाइन्ड' वर्गीकरण तपासा.", hi: "पट्टे पर भरोसा करने से पहले A-रजिस्टर में 'पोरम्बोके' या 'असाइन्ड' वर्गीकरण जाँचें।" },
  },
  {
    id: "adangal",
    term: { en: "Adangal / Pahani & ROR 1-B", mr: "अडंगल / पहाणी व ROR 1-B", hi: "अडंगल / पहाणी व ROR 1-B" },
    aka: "Pattadar Passbook, Meebhoomi, Bhu Bharati (Andhra Pradesh, Telangana)",
    states: ["AP", "TS"],
    short: { en: "The village account of each survey number in Andhra Pradesh and Telangana: owner, possession and crop.", mr: "आंध्र प्रदेश व तेलंगणातील प्रत्येक सर्वे क्रमांकाचा गाव लेखा: मालक, ताबा व पीक.", hi: "आंध्र प्रदेश व तेलंगाना में हर सर्वे नंबर का ग्राम लेखा: मालिक, कब्ज़ा और फसल।" },
    detail: { en: "The Adangal (Pahani in Telangana) records the pattadar, the person in possession, the land type and crops each year. The ROR 1-B is the Record of Rights extract; the Pattadar Passbook is the owner's copy.", mr: "अडंगल (तेलंगणात पहाणी) मध्ये पट्टादार, ताबेदार, जमीन प्रकार व दरवर्षीचे पीक असते. ROR 1-B हा हक्क नोंदीचा उतारा; पट्टादार पासबुक मालकाची प्रत असते.", hi: "अडंगल (तेलंगाना में पहाणी) में पट्टादार, कब्ज़ेदार, भूमि प्रकार और हर साल की फसल होती है। ROR 1-B अधिकार अभिलेख का अंश है; पट्टादार पासबुक मालिक की प्रति है।" },
    buyerTip: { en: "Make sure the possession column names the seller, and that the survey number is not on the prohibited (22A) list.", mr: "ताबा स्तंभात विक्रेत्याचे नाव आहे आणि सर्वे क्रमांक प्रतिबंधित (22A) यादीत नाही हे तपासा.", hi: "सुनिश्चित करें कि कब्ज़ा कॉलम में विक्रेता का नाम है और सर्वे नंबर निषिद्ध (22A) सूची में नहीं है।" },
  },
  {
    id: "index-ii",
    term: { en: "Index II (Sale Registration Summary)", mr: "सूची क्र. २ (इंडेक्स II)", hi: "इंडेक्स II (बिक्री पंजीकरण सार)" },
    aka: "Suchi 2, Index-2, registration abstract",
    states: ["MH", "GJ", "GA"],
    short: {
      en: "The Sub-Registrar's one-page summary of a registered deed: parties, property, price and stamp duty.",
      mr: "नोंदणीकृत दस्ताचा दुय्यम निबंधकाचा एक पानी सारांश: पक्षकार, मिळकत, किंमत व मुद्रांक शुल्क.",
      hi: "पंजीकृत दस्तावेज़ का उप-पंजीयक द्वारा एक पन्ने का सार: पक्षकार, संपत्ति, कीमत और स्टाम्प ड्यूटी।",
    },
    detail: {
      en: "Index II is generated when a deed is registered and can be searched online on the IGR portal. It shows the document number, date, seller and buyer, the property description, the consideration and the market value used for stamp duty. Other states keep the same data in their registration indexes or the EC.",
      mr: "दस्त नोंदणी झाल्यावर सूची २ तयार होते आणि IGR पोर्टलवर ऑनलाइन शोधता येते. त्यात दस्त क्रमांक, तारीख, लिहून देणार व घेणार, मिळकतीचे वर्णन, मोबदला व मुद्रांकासाठीचे बाजारमूल्य असते.",
      hi: "दस्तावेज़ पंजीकृत होते ही इंडेक्स II बनता है और IGR पोर्टल पर ऑनलाइन खोजा जा सकता है। इसमें दस्तावेज़ संख्या, तारीख, विक्रेता व क्रेता, संपत्ति विवरण, प्रतिफल और स्टाम्प ड्यूटी का बाज़ार मूल्य होता है।",
    },
    buyerTip: {
      en: "Pull the Index II of every earlier sale yourself and match names and areas with the title chain the seller gives you.",
      mr: "पूर्वीच्या प्रत्येक विक्रीची सूची २ स्वतः काढा आणि विक्रेत्याने दिलेल्या साखळीशी नावे व क्षेत्र जुळवा.",
      hi: "हर पिछली बिक्री का इंडेक्स II स्वयं निकालें और विक्रेता की दी गई श्रृंखला से नाम व क्षेत्रफल मिलाएँ।",
    },
  },
];

export const GLOSSARY_BY_ID: Record<string, GlossaryTerm> = Object.fromEntries(GLOSSARY.map((g) => [g.id, g]));
