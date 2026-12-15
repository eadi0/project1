/**
 * Official government land-record portals ("Bhulekh" and equivalents), plus
 * ISRO Bhuvan for satellite / thematic maps. We deep-link to these so buyers can
 * cross-check our report against the source; we do not scrape them.
 */
export interface Portal {
  label: string;
  url: string;
  what: string;
}

export const STATE_PORTALS: Record<string, Portal[]> = {
  MH: [
    { label: "Mahabhumi Bhulekh", url: "https://bhulekh.mahabhumi.gov.in", what: "7/12 extract and 8A" },
    { label: "Mahabhunakasha", url: "https://mahabhunakasha.mahabhumi.gov.in", what: "Village cadastral maps" },
    { label: "IGR Maharashtra", url: "https://igrmaharashtra.gov.in", what: "Registered deeds, ready reckoner, stamp duty" },
  ],
  KA: [
    { label: "Bhoomi", url: "https://landrecords.karnataka.gov.in", what: "RTC (Pahani) and mutation status" },
    { label: "Kaveri 2.0", url: "https://kaveri.karnataka.gov.in", what: "Encumbrance certificate, registered deeds" },
  ],
  UP: [{ label: "UP Bhulekh", url: "https://upbhulekh.gov.in", what: "Khatauni" }],
  GJ: [{ label: "AnyRoR", url: "https://anyror.gujarat.gov.in", what: "7/12 and 8A" }],
  RJ: [{ label: "Apna Khata", url: "https://apnakhata.rajasthan.gov.in", what: "Jamabandi" }],
  MP: [{ label: "MP Bhulekh", url: "https://mpbhulekh.gov.in", what: "Khasra / B-1" }],
  TN: [{ label: "TN e-Services", url: "https://eservices.tn.gov.in", what: "Patta / Chitta" }],
  AP: [{ label: "Meebhoomi", url: "https://meebhoomi.ap.gov.in", what: "Adangal / 1-B" }],
  OD: [{ label: "Bhulekh Odisha", url: "https://bhulekh.ori.nic.in", what: "RoR" }],
  HR: [{ label: "Jamabandi Haryana", url: "https://jamabandi.nic.in", what: "Jamabandi / mutation" }],
  WB: [{ label: "Banglarbhumi", url: "https://banglarbhumi.gov.in", what: "Khatian / plot info" }],
  BR: [{ label: "Bihar Bhumi", url: "https://biharbhumi.bihar.gov.in", what: "Jamabandi" }],
};

export const NATIONAL_PORTALS: Portal[] = [
  { label: "ISRO Bhuvan", url: "https://bhuvan.nrsc.gov.in", what: "Satellite imagery, land use, flood hazard layers" },
  { label: "eCourts", url: "https://services.ecourts.gov.in", what: "Pending civil cases by party name" },
];

export function portalsFor(stateCode: string): Portal[] {
  return [...(STATE_PORTALS[stateCode] ?? []), ...NATIONAL_PORTALS];
}
