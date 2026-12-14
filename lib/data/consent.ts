import type { Localized } from "@/lib/types/domain";

export const CONSENT_NOTICE_VERSION = "ZC-DPDP-NOTICE-v2.1 (2026-11)";

export interface ConsentPurpose {
  id: string;
  required: boolean;
  label: Localized;
}

/** DPDP Act 2023 (Sec. 5–6): itemised notice, specific purposes, free & unambiguous consent. */
export const CONSENT_PURPOSES: ConsentPurpose[] = [
  {
    id: "TITLE_VERIFICATION",
    required: true,
    label: {
      en: "I consent to ZameenCheck processing my identity proof and the property documents I upload solely to verify title and prepare my due-diligence report.",
      mr: "माझे ओळखपत्र व मी अपलोड केलेली मालमत्ता कागदपत्रे केवळ मालकी पडताळणी व अहवालासाठी वापरण्यास मी संमती देतो/देते.",
      hi: "मैं सहमति देता/देती हूँ कि ZameenCheck मेरे पहचान-पत्र और अपलोड किए गए संपत्ति दस्तावेज़ों को केवल स्वामित्व सत्यापन व रिपोर्ट के लिए प्रोसेस करे।",
    },
  },
  {
    id: "SHARE_WITH_EMPANELLED_PARTNERS",
    required: true,
    label: {
      en: "I consent to sharing these documents only with the empanelled advocate and licensed surveyor assigned to my order.",
      mr: "ही कागदपत्रे फक्त माझ्या ऑर्डरसाठी नेमलेल्या वकील व सर्वेक्षकासोबत शेअर करण्यास मी संमती देतो/देते.",
      hi: "मैं सहमति देता/देती हूँ कि ये दस्तावेज़ केवल मेरे ऑर्डर के लिए नियुक्त अधिवक्ता और सर्वेयर के साथ साझा हों।",
    },
  },
  {
    id: "RETENTION_ACK",
    required: true,
    label: {
      en: "I understand my data is retained for 3 years after the order closes (or as required by law) and that I can access, correct, withdraw consent or request erasure at any time.",
      mr: "ऑर्डर बंद झाल्यानंतर ३ वर्षे माहिती ठेवली जाईल आणि मी कधीही पाहू, दुरुस्त करू, संमती मागे घेऊ किंवा हटवण्याची विनंती करू शकतो/शकते हे मला समजले.",
      hi: "मैं समझता/समझती हूँ कि ऑर्डर बंद होने के 3 वर्ष बाद तक डेटा रखा जाएगा और मैं कभी भी देख, सुधार, सहमति वापस या मिटाने का अनुरोध कर सकता/सकती हूँ।",
    },
  },
  {
    id: "PRODUCT_UPDATES",
    required: false,
    label: {
      en: "(Optional) Send me WhatsApp / email alerts when rules change for my property's state.",
      mr: "(ऐच्छिक) माझ्या राज्यातील नियम बदलल्यास WhatsApp / ईमेल सूचना पाठवा.",
      hi: "(वैकल्पिक) मेरे राज्य के नियम बदलने पर WhatsApp / ईमेल अलर्ट भेजें।",
    },
  },
];

export const REQUIRED_CONSENT_IDS = CONSENT_PURPOSES.filter((p) => p.required).map((p) => p.id);
