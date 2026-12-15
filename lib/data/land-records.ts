import type { LandRecord, LgdCodes } from "@/lib/types/domain";
import { distanceKm, normaliseUlpin } from "@/lib/units";

/**
 * Mock Record-of-Rights dataset for the Pune (MH) and Bengaluru (KA) launch.
 * In production this module is replaced by connectors to Mahabhumi / Bhoomi,
 * IGR e-Search / Kaveri EC and e-Courts; the shape of LandRecord stays the same.
 * All names below are fictitious.
 */

/** Build an irregular quadrilateral of roughly `areaSqm` around a centroid. */
function parcel(lat: number, lng: number, areaSqm: number, skew = 0.15): Array<[number, number]> {
  const side = Math.sqrt(areaSqm);
  const dLat = side / 2 / 111_320;
  const dLng = side / 2 / (111_320 * Math.cos((lat * Math.PI) / 180));
  return [
    [lat + dLat, lng - dLng * (1 - skew)],
    [lat + dLat * (1 - skew), lng + dLng],
    [lat - dLat, lng + dLng * (1 + skew / 2)],
    [lat - dLat * (1 + skew / 2), lng - dLng],
  ];
}

const R: LandRecord[] = [
  /* ───────────── PUNE ───────────── */
  {
    id: "MH-PUN-HAV-WAGHOLI-1123-2",
    stateCode: "MH",
    district: "Pune",
    taluka: "Haveli",
    village: "Wagholi",
    surveyNo: "1123",
    hissa: "2",
    ulpin: "MH25PN0WGH1123",
    zoneId: "MH-PUNE-PMC",
    owners: [{ name: "Suresh Ramchandra Pawar", share: "1/1", viaMutation: "Ferfar 18734" }],
    landClass: "NA_RESIDENTIAL",
    planningZone: "RESIDENTIAL",
    tenure: "OCCUPANT_CLASS_I",
    cultivation: "NOT_APPLICABLE",
    areaSqm: 278.71,
    circleRatePerSqm: 13500,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: true,
    reraRegistered: null,
    naOrderRef: "NA/SR/Haveli/412/2014 (Collector, Pune)",
    mapMatch: { status: "MATCH", recordAreaSqm: 278.71, mapAreaSqm: 279.4, note: "Bhu-Naksha parcel area within 0.3% of 7/12." },
    encumbrances: [],
    mutations: [
      { number: "18734", date: "2016-03-11", type: "Sale", status: "CERTIFIED", summary: "Sale by Vasant Kale to Suresh Pawar (Doc 2271/2016, Haveli-3)." },
      { number: "15022", date: "2014-08-02", type: "NA order", status: "CERTIFIED", summary: "Non-agricultural residential use recorded per Collector order." },
      { number: "11208", date: "2009-05-19", type: "Partition", status: "CERTIFIED", summary: "Family partition among Kale brothers; Hissa 2 allotted to Vasant Kale." },
    ],
    litigation: [],
    titleChain: [
      { year: 1994, instrument: "Inheritance (Varas)", from: "Late Dnyanoba Kale", to: "Kale brothers (3)", documentRef: "Ferfar 6120", verified: true },
      { year: 2009, instrument: "Registered Partition Deed", from: "Kale brothers", to: "Vasant Dnyanoba Kale", documentRef: "Doc 4410/2009, Haveli-3", verified: true },
      { year: 2014, instrument: "NA Conversion Order", from: "Collector, Pune", to: "Vasant Dnyanoba Kale", documentRef: "NA/SR/Haveli/412/2014", verified: true },
      { year: 2016, instrument: "Registered Sale Deed", from: "Vasant Dnyanoba Kale", to: "Suresh Ramchandra Pawar", documentRef: "Doc 2271/2016, Haveli-3", verified: true },
    ],
    coords: { lat: 18.5793, lng: 73.9787 },
    polygon: parcel(18.5793, 73.9787, 278.71),
    lastFetchedFrom: "Mahabhumi digitally-signed 7/12 + IGR e-Search",
    lastUpdated: "2026-12-10",
  },
  {
    id: "MH-PUN-MUL-HINJEWADI-245",
    stateCode: "MH",
    district: "Pune",
    taluka: "Mulshi",
    village: "Hinjewadi",
    surveyNo: "245",
    ulpin: "MH25PN1HJW0245",
    zoneId: "MH-PUNE-PMRDA-GP",
    owners: [
      { name: "Shantaram Bapu Sakhare", share: "1/2", viaMutation: "Ferfar 4410", remark: "Deceased (2025) — heirship Ferfar 9921 pending" },
      { name: "Lata Shantaram Sakhare", share: "1/4", viaMutation: "Ferfar 4410" },
      { name: "Ganesh Shantaram Sakhare", share: "1/4", viaMutation: "Ferfar 4410" },
    ],
    landClass: "AGRICULTURAL",
    planningZone: "RESIDENTIAL",
    tenure: "OCCUPANT_CLASS_I",
    cultivation: "IRRIGATED",
    areaSqm: 12100,
    circleRatePerSqm: 3200,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: null,
    reraRegistered: null,
    mapMatch: { status: "MATCH", recordAreaSqm: 12100, mapAreaSqm: 12035, note: "Within 0.6% — acceptable survey tolerance." },
    encumbrances: [],
    mutations: [
      { number: "9921", date: "2025-10-04", type: "Heirship (Varas)", status: "PENDING", summary: "Names of 2 married daughters and son to be added after death of Shantaram Sakhare. 15-day objection notice issued." },
      { number: "4410", date: "2001-01-22", type: "Inheritance", status: "CERTIFIED", summary: "Land devolved on Shantaram, Lata and Ganesh Sakhare." },
    ],
    litigation: [],
    titleChain: [
      { year: 1989, instrument: "Inheritance", from: "Late Bapu Sakhare", to: "Shantaram Bapu Sakhare", documentRef: "Ferfar 2214", verified: true },
      { year: 2001, instrument: "Family arrangement (Varas)", from: "Shantaram Sakhare", to: "Shantaram, Lata & Ganesh Sakhare", documentRef: "Ferfar 4410", verified: true },
      { year: 2025, instrument: "Heirship mutation (pending)", from: "Late Shantaram Sakhare", to: "Legal heirs incl. 2 daughters", documentRef: "Ferfar 9921", verified: false },
    ],
    coords: { lat: 18.5913, lng: 73.7389 },
    polygon: parcel(18.5913, 73.7389, 12100, 0.25),
    lastFetchedFrom: "Mahabhumi digitally-signed 7/12 + Ferfar register",
    lastUpdated: "2026-12-09",
  },
  {
    id: "MH-PUN-HAV-KADAMWAKVASTI-88-1A",
    stateCode: "MH",
    district: "Pune",
    taluka: "Haveli",
    village: "Kadamwak Vasti",
    surveyNo: "88",
    hissa: "1A",
    ulpin: "MH25PN0KDV0881",
    zoneId: "MH-PUNE-PMRDA-GP",
    owners: [{ name: "Rohidas Maruti Gaikwad", share: "1/1", viaMutation: "Ferfar 3302" }],
    landClass: "AGRICULTURAL",
    planningZone: "AGRICULTURAL",
    tenure: "OCCUPANT_CLASS_I",
    cultivation: "DRY",
    areaSqm: 404.69,
    circleRatePerSqm: 2800,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: null,
    reraRegistered: null,
    mapMatch: { status: "PARTIAL", recordAreaSqm: 404.69, mapAreaSqm: 371.2, note: "Map parcel is 8.3% smaller; possible road widening." },
    encumbrances: [
      { kind: "BANK_CHARGE", holder: "Pune District Central Co-op Bank, Loni Kalbhor branch", amount: 650000, since: "2022-06-14", note: "Crop + term loan charge in 'Other Rights' column." },
    ],
    mutations: [
      { number: "5871", date: "2022-06-20", type: "Loan charge (Boja)", status: "CERTIFIED", summary: "Charge of PDCC Bank recorded for ₹6,50,000." },
      { number: "3302", date: "2012-02-02", type: "Sale", status: "CERTIFIED", summary: "Purchase of 4 guntha fragment by Rohidas Gaikwad (unregistered agreement later registered)." },
    ],
    litigation: [],
    titleChain: [
      { year: 1997, instrument: "Inheritance", from: "Late Maruti Gaikwad", to: "Gaikwad family", documentRef: "Ferfar 1440", verified: true },
      { year: 2012, instrument: "Sale Deed (fragment)", from: "Bhimrao Gaikwad", to: "Rohidas Maruti Gaikwad", documentRef: "Doc 1187/2012, Haveli-7", verified: false },
    ],
    coords: { lat: 18.4985, lng: 74.0045 },
    polygon: parcel(18.4985, 74.0045, 404.69, 0.3),
    lastFetchedFrom: "Mahabhumi digitally-signed 7/12",
    lastUpdated: "2026-12-08",
  },
  {
    id: "MH-PUN-MAV-KAMSHET-17",
    stateCode: "MH",
    district: "Pune",
    taluka: "Maval",
    village: "Kamshet",
    surveyNo: "17",
    ulpin: "MH25PN2KMS0017",
    zoneId: "MH-PUNE-PMRDA-GP",
    owners: [
      { name: "Dattatray Kisan Thakar", share: "1/2", viaMutation: "Ferfar 812" },
      { name: "Sunanda Dattatray Thakar", share: "1/2", viaMutation: "Ferfar 812" },
    ],
    landClass: "AGRICULTURAL",
    planningZone: "GREEN_BELT",
    tenure: "OCCUPANT_CLASS_II",
    cultivation: "DRY",
    areaSqm: 8100,
    circleRatePerSqm: 650,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: null,
    reraRegistered: null,
    mapMatch: { status: "MISMATCH", recordAreaSqm: 8100, mapAreaSqm: 6420, note: "Map parcel is 20.7% smaller than 7/12 — boundary dispute likely with neighbouring Gat 18." },
    encumbrances: [],
    mutations: [{ number: "812", date: "1999-07-30", type: "Regrant (Inam abolition)", status: "CERTIFIED", summary: "Re-granted as Occupant Class-II; transfer requires Collector permission." }],
    litigation: [
      { forum: "Tehsildar, Maval (RTS Appeal)", caseNumber: "RTS/Appeal/221/2024", status: "PENDING", summary: "Boundary objection by owner of Gat 18." },
    ],
    titleChain: [
      { year: 1999, instrument: "Regrant order (Class-II)", from: "Government of Maharashtra", to: "Thakar family", documentRef: "Ferfar 812", verified: true },
    ],
    coords: { lat: 18.759, lng: 73.552 },
    polygon: parcel(18.759, 73.552, 8100, 0.35),
    lastFetchedFrom: "Mahabhumi digitally-signed 7/12 + e-Courts / RCMS",
    lastUpdated: "2026-12-05",
  },
  {
    id: "MH-PUN-MAV-TALEGAON-302-4",
    stateCode: "MH",
    district: "Pune",
    taluka: "Maval",
    village: "Talegaon Dabhade",
    surveyNo: "302",
    hissa: "4",
    ulpin: "MH25PN2TLG3024",
    zoneId: "MH-PUNE-MC",
    owners: [{ name: "Shree Ganesh Landmarks LLP (through partner Amit Joshi)", share: "1/1", viaMutation: "Ferfar 20455" }],
    landClass: "NA_RESIDENTIAL",
    planningZone: "RESIDENTIAL",
    tenure: "OCCUPANT_CLASS_I",
    cultivation: "NOT_APPLICABLE",
    areaSqm: 222.97,
    circleRatePerSqm: 6200,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: true,
    reraRegistered: true,
    naOrderRef: "PMRDA/NA/Maval/88/2023",
    mapMatch: { status: "PARTIAL", recordAreaSqm: 222.97, mapAreaSqm: 209.5, note: "Sub-plot demarcation not yet updated on Bhu-Naksha (6% variance)." },
    encumbrances: [],
    mutations: [
      { number: "20455", date: "2023-09-12", type: "Sale (to developer)", status: "CERTIFIED", summary: "Purchase of Gat 302 Hissa 4 by Shree Ganesh Landmarks LLP." },
      { number: "20511", date: "2023-11-03", type: "NA order", status: "CERTIFIED", summary: "Residential NA as per PMRDA sanctioned layout (MahaRERA P52100054321)." },
    ],
    litigation: [],
    titleChain: [
      { year: 1995, instrument: "Inheritance", from: "Late Baburao Dabhade", to: "Dabhade family", documentRef: "Ferfar 9921", verified: true },
      { year: 2023, instrument: "Registered Sale Deed", from: "Dabhade family (7 co-owners)", to: "Shree Ganesh Landmarks LLP", documentRef: "Doc 8812/2023, Maval", verified: true },
    ],
    coords: { lat: 18.7351, lng: 73.6755 },
    polygon: parcel(18.7351, 73.6755, 222.97),
    lastFetchedFrom: "Mahabhumi 7/12 + MahaRERA",
    lastUpdated: "2026-12-11",
  },

  /* ───────────── BENGALURU ───────────── */
  {
    id: "KA-BLR-ANE-CHANDAPURA-45-3",
    stateCode: "KA",
    district: "Bengaluru Urban",
    taluka: "Anekal",
    village: "Chandapura",
    surveyNo: "45",
    hissa: "3",
    ulpin: "KA20BU1CDP0453",
    zoneId: "KA-BLR-CMC",
    owners: [{ name: "Nagaraj Venkataramaiah", share: "1/1", viaMutation: "MR 112/2018-19" }],
    landClass: "NA_RESIDENTIAL",
    planningZone: "RESIDENTIAL",
    tenure: "FREEHOLD",
    cultivation: "NOT_APPLICABLE",
    areaSqm: 139.35,
    circleRatePerSqm: 23680,
    khataType: "A_KHATA",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: true,
    reraRegistered: null,
    naOrderRef: "ALN(A)SR/112/2015-16 (DC, Bengaluru Urban)",
    mapMatch: { status: "MATCH", recordAreaSqm: 139.35, mapAreaSqm: 139.9, note: "Matches approved layout (30 × 50 ft)." },
    encumbrances: [],
    mutations: [
      { number: "MR 112/2018-19", date: "2018-07-21", type: "Sale", status: "CERTIFIED", summary: "Khata transferred to Nagaraj V. after registered sale." },
      { number: "MR 41/2015-16", date: "2015-12-02", type: "Conversion", status: "CERTIFIED", summary: "DC conversion for residential layout recorded." },
    ],
    litigation: [],
    titleChain: [
      { year: 1992, instrument: "Partition Deed", from: "Muniyappa family", to: "Krishnappa M.", documentRef: "Doc 3321/1992-93, Anekal", verified: true },
      { year: 2014, instrument: "Sale Deed (bulk land)", from: "Krishnappa M.", to: "Sri Sai Enclave Developers", documentRef: "Doc 7710/2014-15, Anekal", verified: true },
      { year: 2016, instrument: "Release of civic amenity & roads (relinquishment)", from: "Sri Sai Enclave Developers", to: "Anekal Planning Authority", documentRef: "Doc 1140/2016-17", verified: true },
      { year: 2018, instrument: "Sale Deed (site)", from: "Sri Sai Enclave Developers", to: "Nagaraj Venkataramaiah", documentRef: "Doc 5402/2018-19, Attibele SRO", verified: true },
    ],
    coords: { lat: 12.8, lng: 77.705 },
    polygon: parcel(12.8, 77.705, 139.35),
    lastFetchedFrom: "Bhoomi RTC + Kaveri 2.0 EC + e-Khata",
    lastUpdated: "2026-12-12",
  },
  {
    id: "KA-BLR-BEE-VARTHUR-112-2",
    stateCode: "KA",
    district: "Bengaluru Urban",
    taluka: "Bengaluru South",
    village: "Varthur",
    surveyNo: "112",
    hissa: "2",
    ulpin: "KA20BU2VRT1122",
    zoneId: "KA-BLR-GBA",
    owners: [{ name: "Chikkamuniyappa (GPA holder: Ravi Kumar S.)", share: "1/1", viaMutation: "MR 88/2004-05" }],
    landClass: "AGRICULTURAL",
    planningZone: "RESIDENTIAL",
    tenure: "FREEHOLD",
    cultivation: "DRY",
    areaSqm: 111.48,
    circleRatePerSqm: 3700,
    khataType: "B_KHATA",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: false,
    reraRegistered: null,
    mapMatch: { status: "MISMATCH", recordAreaSqm: 111.48, mapAreaSqm: 4856, note: "RTC shows whole survey no. (1 A 8 G); the 30×40 'site' has no separate hissa/podi." },
    encumbrances: [],
    mutations: [{ number: "MR 88/2004-05", date: "2004-11-09", type: "Inheritance", status: "CERTIFIED", summary: "Land devolved on Chikkamuniyappa." }],
    litigation: [
      { forum: "City Civil Court, Bengaluru", caseNumber: "O.S. 4417/2023", status: "PENDING", summary: "Suit for partition by co-heirs challenging GPA sales of sites." },
    ],
    titleChain: [
      { year: 2004, instrument: "Inheritance", from: "Late Muniyappa", to: "Chikkamuniyappa", documentRef: "MR 88/2004-05", verified: true },
      { year: 2019, instrument: "General Power of Attorney (unregistered)", from: "Chikkamuniyappa", to: "Ravi Kumar S.", documentRef: "Notarised GPA", verified: false },
    ],
    coords: { lat: 12.94, lng: 77.747 },
    polygon: parcel(12.94, 77.747, 111.48),
    lastFetchedFrom: "Bhoomi RTC + GBA e-Khata + e-Courts",
    lastUpdated: "2026-12-12",
  },
  {
    id: "KA-BLR-DEV-KUNDANA-78",
    stateCode: "KA",
    district: "Bengaluru Rural",
    taluka: "Devanahalli",
    village: "Kundana",
    surveyNo: "78",
    ulpin: "KA21BR1KND0078",
    zoneId: "KA-BLR-GP",
    owners: [{ name: "Hanumanthaiah", share: "1/1", viaMutation: "MR 19/1981-82", remark: "Darkhast grant to SC beneficiary" }],
    landClass: "AGRICULTURAL",
    planningZone: "AGRICULTURAL",
    tenure: "GOVT_GRANTED",
    cultivation: "DRY",
    areaSqm: 9105.43,
    circleRatePerSqm: 1235,
    khataType: "NONE",
    isGrantedSCSTLand: true,
    acquisitionNotified: false,
    layoutApproved: null,
    reraRegistered: null,
    mapMatch: { status: "MATCH", recordAreaSqm: 9105.43, mapAreaSqm: 9050, note: "Matches survey sketch." },
    encumbrances: [],
    mutations: [{ number: "MR 19/1981-82", date: "1981-09-14", type: "Darkhast grant", status: "CERTIFIED", summary: "Land granted to Hanumanthaiah (SC) under Land Grant Rules — non-alienation clause." }],
    litigation: [],
    titleChain: [{ year: 1981, instrument: "Government grant (Saguvali chit)", from: "Government of Karnataka", to: "Hanumanthaiah", documentRef: "LND/SR/19/1981-82", verified: true }],
    coords: { lat: 13.218, lng: 77.635 },
    polygon: parcel(13.218, 77.635, 9105.43, 0.2),
    lastFetchedFrom: "Bhoomi RTC + Kaveri EC",
    lastUpdated: "2026-12-07",
  },
  {
    id: "KA-BLR-YEL-JAKKUR-21-4",
    stateCode: "KA",
    district: "Bengaluru Urban",
    taluka: "Yelahanka",
    village: "Jakkur",
    surveyNo: "21",
    hissa: "4",
    ulpin: "KA20BU3JKR0214",
    zoneId: "KA-BLR-GBA",
    owners: [
      { name: "Sowmya Ramesh", share: "1/2", viaMutation: "MR 204/2012-13" },
      { name: "Ramesh Gowda K.", share: "1/2", viaMutation: "MR 204/2012-13" },
    ],
    landClass: "AGRICULTURAL",
    planningZone: "RESIDENTIAL",
    tenure: "FREEHOLD",
    cultivation: "DRY",
    areaSqm: 6070.28,
    circleRatePerSqm: 9880,
    khataType: "NONE",
    isGrantedSCSTLand: false,
    acquisitionNotified: false,
    layoutApproved: null,
    reraRegistered: null,
    mapMatch: { status: "PARTIAL", recordAreaSqm: 6070.28, mapAreaSqm: 5710, note: "5.9% shortfall on survey sketch — hissa podi pending." },
    encumbrances: [
      { kind: "BANK_CHARGE", holder: "Canara Bank, Yelahanka New Town", amount: 4500000, since: "2021-03-02", note: "Equitable mortgage by deposit of title deeds (EC entry)." },
    ],
    mutations: [{ number: "MR 204/2012-13", date: "2012-10-18", type: "Sale", status: "CERTIFIED", summary: "Purchased by Ramesh Gowda K. and Sowmya Ramesh." }],
    litigation: [],
    titleChain: [
      { year: 1996, instrument: "Partition Deed", from: "Byregowda family", to: "Nanjegowda B.", documentRef: "Doc 2290/1996-97, Yelahanka", verified: true },
      { year: 2012, instrument: "Sale Deed", from: "Nanjegowda B.", to: "Ramesh Gowda K. & Sowmya Ramesh", documentRef: "Doc 6631/2012-13, Yelahanka", verified: true },
    ],
    coords: { lat: 13.078, lng: 77.606 },
    polygon: parcel(13.078, 77.606, 6070.28, 0.2),
    lastFetchedFrom: "Bhoomi RTC + Kaveri 2.0 EC",
    lastUpdated: "2026-12-10",
  },
];

/**
 * Official LGD codes (Local Government Directory snapshot 2026-12-08), so a
 * selection made in the pan-India location picker resolves to these records.
 */
const LGD: Record<string, LgdCodes> = {
  "MH-PUN-HAV-WAGHOLI-1123-2": { stateCode: 27, districtCode: 490, subDistrictCode: 4193, villageCode: 556327, villageName: "Wagholi" },
  "MH-PUN-MUL-HINJEWADI-245": { stateCode: 27, districtCode: 490, subDistrictCode: 4192, villageCode: 556201, villageName: "Hinjavadi" },
  "MH-PUN-HAV-KADAMWAKVASTI-88-1A": { stateCode: 27, districtCode: 490, subDistrictCode: 4193, villageCode: 556314, villageName: "Kadamwak Wasti" },
  "MH-PUN-MAV-KAMSHET-17": { stateCode: 27, districtCode: 490, subDistrictCode: 4191, villageCode: 555934, villageName: "Khamshet" },
  "MH-PUN-MAV-TALEGAON-302-4": { stateCode: 27, districtCode: 490, subDistrictCode: 4191, villageCode: 556031, villageName: "Talegaon Dabhade" },
  "KA-BLR-ANE-CHANDAPURA-45-3": { stateCode: 29, districtCode: 525, subDistrictCode: 5545, villageCode: 613261, villageName: "Chandapura" },
  "KA-BLR-BEE-VARTHUR-112-2": { stateCode: 29, districtCode: 525, subDistrictCode: 5543, villageCode: 612964, villageName: "Varthur" },
  "KA-BLR-DEV-KUNDANA-78": { stateCode: 29, districtCode: 526, subDistrictCode: 5603, villageCode: 625276, villageName: "Kundana" },
  "KA-BLR-YEL-JAKKUR-21-4": { stateCode: 29, districtCode: 525, subDistrictCode: 7103, villageCode: 938535, villageName: "Jakkuru" },
};
for (const r of R) r.lgd = LGD[r.id];

export const LAND_RECORDS: readonly LandRecord[] = R;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const normSurvey = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "").replace(/[-\\]/g, "/");

export function getRecordById(id: string): LandRecord | undefined {
  return R.find((r) => r.id === id);
}

export function findByUlpin(ulpin: string): LandRecord | undefined {
  const u = normaliseUlpin(ulpin);
  return R.find((r) => r.ulpin === u);
}

export function findByHierarchy(q: { stateCode: string; district: string; taluka: string; village: string; surveyNo: string }): LandRecord | undefined {
  const target = normSurvey(q.surveyNo);
  return R.find((r) => {
    if (r.stateCode !== q.stateCode.toUpperCase()) return false;
    if (norm(r.district) !== norm(q.district) || norm(r.taluka) !== norm(q.taluka) || norm(r.village) !== norm(q.village)) return false;
    const full = normSurvey(r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo);
    return target === full || target === normSurvey(r.surveyNo);
  });
}

/** Resolve a pan-India location-picker selection (LGD village code + survey number). */
export function findByLgd(villageCode: number, surveyNo: string): LandRecord | undefined {
  const target = normSurvey(surveyNo);
  return R.find((r) => {
    if (r.lgd?.villageCode !== villageCode) return false;
    const full = normSurvey(r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo);
    return target === full || target === normSurvey(r.surveyNo);
  });
}

/** Sample parcels on file for an LGD village (to suggest when a survey number misses). */
export function surveysInLgdVillage(villageCode: number) {
  return R.filter((r) => r.lgd?.villageCode === villageCode).map((r) => ({ id: r.id, survey: r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo }));
}

export function findNearest(lat: number, lng: number, maxKm = 4): { record: LandRecord; distanceKm: number } | undefined {
  let best: { record: LandRecord; distanceKm: number } | undefined;
  for (const r of R) {
    const d = distanceKm({ lat, lng }, r.coords);
    if (d <= maxKm && (!best || d < best.distanceKm)) best = { record: r, distanceKm: d };
  }
  return best;
}

export interface GeoNode {
  name: string;
  children: GeoNode[];
}

/** State → District → Taluka → Village → Survey tree derived from available records. */
export function geographyTree(stateCode: string): GeoNode[] {
  const districts: GeoNode[] = [];
  const getOrAdd = (list: GeoNode[], name: string) => {
    let n = list.find((x) => x.name === name);
    if (!n) {
      n = { name, children: [] };
      list.push(n);
    }
    return n;
  };
  for (const r of R.filter((x) => x.stateCode === stateCode.toUpperCase())) {
    const d = getOrAdd(districts, r.district);
    const t = getOrAdd(d.children, r.taluka);
    const v = getOrAdd(t.children, r.village);
    getOrAdd(v.children, r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo);
  }
  return districts;
}

/** Public, lightweight list for the map. */
export function mapParcels() {
  return R.map((r) => ({
    id: r.id,
    stateCode: r.stateCode,
    label: `${r.village} · ${r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo}`,
    coords: r.coords,
  }));
}
