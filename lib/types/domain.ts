/**
 * ZameenCheck core domain model.
 * Everything state-specific lives in a State Rule Pack (lib/rule-packs/*.json);
 * these types are deliberately state-agnostic.
 */

export type Lang = "en" | "mr" | "hi";

/** A string with optional Marathi / Hindi translations. English is mandatory and is the fallback. */
export interface Localized {
  en: string;
  mr?: string;
  hi?: string;
}

export const BUYER_PROFILES = ["RESIDENT_INDIAN", "NON_FARMER", "AGRICULTURIST", "NRI_OCI"] as const;
export type BuyerProfile = (typeof BUYER_PROFILES)[number];

export const LAND_CLASSES = ["AGRICULTURAL", "NA_RESIDENTIAL", "NA_COMMERCIAL", "NA_INDUSTRIAL"] as const;
export type LandClass = (typeof LAND_CLASSES)[number];

export type Tenure = "OCCUPANT_CLASS_I" | "OCCUPANT_CLASS_II" | "GOVT_GRANTED" | "FREEHOLD";
export type PlanningZone = "RESIDENTIAL" | "COMMERCIAL" | "INDUSTRIAL" | "AGRICULTURAL" | "GREEN_BELT" | "NONE";
export type KhataType = "A_KHATA" | "B_KHATA" | "NONE";
export type CultivationType = "DRY" | "IRRIGATED" | "NOT_APPLICABLE";
export type MapMatchStatus = "MATCH" | "PARTIAL" | "MISMATCH";

/** Traffic-light verdict used everywhere in the UI. */
export type Verdict = "CLEAR" | "NEEDS_ACTION" | "RED_FLAG";
/** Severity of an individual rule finding. */
export type Severity = "PASS" | "ACTION" | "BLOCK";

export interface Owner {
  name: string;
  /** Share as a fraction string from the RoR, e.g. "1/2". */
  share: string;
  /** Mutation entry (Ferfar / MR number) through which this owner's name came on record. */
  viaMutation: string;
  /** e.g. "Deceased — heirship mutation pending" */
  remark?: string;
}

export interface MutationEntry {
  number: string;
  date: string; // ISO date
  type: string; // Sale, Heirship, Partition, Loan charge, NA order...
  status: "CERTIFIED" | "PENDING" | "REJECTED";
  summary: string;
}

export interface Encumbrance {
  kind: "BANK_CHARGE" | "COURT_ATTACHMENT" | "GOVT_DUES" | "TENANCY" | "EASEMENT";
  holder: string;
  amount?: number;
  since: string; // ISO date
  note: string;
}

export interface LitigationCase {
  forum: string; // Civil Court / Tehsildar / SDO / High Court
  caseNumber: string;
  status: "PENDING" | "DISPOSED";
  summary: string;
}

export interface TitleLink {
  year: number;
  instrument: string; // Sale Deed, Gift Deed, Partition, Will, Heirship...
  from: string;
  to: string;
  documentRef: string; // Doc no. / SRO
  verified: boolean;
}

export interface LandRecord {
  id: string;
  stateCode: string; // must match a rule pack's stateCode
  district: string;
  taluka: string;
  village: string;
  surveyNo: string; // Gat / Survey / Sy. No.
  hissa?: string;
  /** 14-character alphanumeric Unique Land Parcel Identification Number (Bhu-Aadhaar). */
  ulpin: string;
  /** Rule-pack zone used for stamp duty (links the record to the cost calculator). */
  zoneId: string;
  owners: Owner[];
  landClass: LandClass;
  planningZone: PlanningZone;
  tenure: Tenure;
  cultivation: CultivationType;
  areaSqm: number;
  /** Ready Reckoner / Guidance value in ₹ per sq. metre. */
  circleRatePerSqm: number;
  khataType: KhataType;
  isGrantedSCSTLand: boolean;
  acquisitionNotified: boolean;
  layoutApproved: boolean | null;
  reraRegistered: boolean | null;
  naOrderRef?: string;
  mapMatch: { status: MapMatchStatus; recordAreaSqm: number; mapAreaSqm: number; note: string };
  encumbrances: Encumbrance[];
  mutations: MutationEntry[];
  litigation: LitigationCase[];
  titleChain: TitleLink[];
  /** WGS84 centroid. */
  coords: { lat: number; lng: number };
  /** Simplified parcel polygon in the same projection as coords (for the map). */
  polygon: Array<[number, number]>;
  lastFetchedFrom: string;
  lastUpdated: string;
  /** Official Local Government Directory codes for State → District → Sub-District → Village. */
  lgd?: LgdCodes;
}

export interface LgdCodes {
  stateCode: number;
  districtCode: number;
  subDistrictCode: number;
  villageCode: number;
  /** Village name exactly as LGD spells it (may differ from the revenue record, e.g. "Hinjavadi"). */
  villageName: string;
}

/* ───────────────────────── Orders / Deal tracker ───────────────────────── */

export type ProductCode = "TITLE_REPORT_30Y" | "GROUND_SURVEY";

export const STAGE_KEYS = [
  "PUBLIC_RECORD_PULL",
  "EC_SEARCH_30Y",
  "ECOURTS_CHECK",
  "ADVOCATE_SIGNOFF",
  "SRO_REGISTRATION",
  "MUTATION_TRACKER",
] as const;
export type StageKey = (typeof STAGE_KEYS)[number];
export type StageStatus = "DONE" | "ACTIVE" | "PENDING" | "BLOCKED";

export interface Stage {
  key: StageKey;
  status: StageStatus;
  completedAt?: string;
  note?: string;
}

export type ChecklistAnswer = "PASS" | "FAIL" | "NA";

export interface ChecklistEntry {
  answer: ChecklistAnswer | null;
  note: string;
}

export interface ConsentRecord {
  noticeVersion: string;
  purposes: string[];
  grantedAt: string;
  /** Optional purposes the principal declined. */
  declined: string[];
  withdrawnAt?: string;
}

export interface UploadedDocument {
  id: string;
  name: string;
  kind: "ID_PROOF" | "PROPERTY_DOCUMENT" | "SURVEY_SKETCH" | "OTHER";
  sizeBytes: number;
  sha256: string;
  uploadedAt: string;
  uploadedBy: "BUYER" | "ADVOCATE" | "SURVEYOR";
}

export interface TitleCertificate {
  certificateNo: string;
  issuedAt: string;
  verdict: Verdict;
  opinion: string;
  advocate: { name: string; enrolmentNo: string; barCouncil: string };
  /** SHA-256 over the canonical certificate payload. */
  digest: string;
  signatureAlgorithm: string;
}

export interface SurveyReport {
  submittedAt: string;
  surveyor: { name: string; licenceNo: string };
  measuredAreaSqm: number;
  boundaryMatch: boolean;
  encroachmentFound: boolean;
  accessRoad: boolean;
  remarks: string;
}

export interface MutationProgress {
  entryNumber: string;
  appliedAt: string;
  status: "APPLIED" | "NOTICE_ISSUED" | "CERTIFIED";
  updatedAt: string;
}

export interface Order {
  id: string;
  createdAt: string;
  recordId: string;
  plotLabel: string;
  stateCode: string;
  products: ProductCode[];
  amountPaid: number;
  paymentRef: string;
  buyer: { name: string; phone: string; email: string };
  consent: ConsentRecord;
  stages: Stage[];
  assignedAdvocate: { name: string; enrolmentNo: string; barCouncil: string } | null;
  assignedSurveyor: { name: string; licenceNo: string } | null;
  checklist: Record<string, ChecklistEntry>;
  certificate: TitleCertificate | null;
  survey: SurveyReport | null;
  documents: UploadedDocument[];
  registration: { documentNo: string; sro: string; registeredAt: string } | null;
  mutation: MutationProgress | null;
  /** Token money held with a regulated escrow partner; released only when all gates are TRUE. */
  escrow: EscrowVault | null;
  /** Post-sale "24/7 Land Watchdog" subscription. */
  watchdog: WatchdogSubscription | null;
  /** Append-only audit trail of every state change. */
  audit: AuditEntry[];
}

export interface EscrowVault {
  tokenAmount: number;
  provider: string;
  accountRef: string;
  openedAt: string;
}

export type EscrowGateKey = "TITLE_CLEARED" | "DEED_REGISTERED" | "MUTATION_CERTIFIED";

export interface WatchdogSubscription {
  enabled: boolean;
  plan: "ANNUAL";
  feePerYear: number;
  since: string;
  renewsOn: string;
  /** What is re-queried on every scan. */
  monitors: string[];
}

export type AuditActor = "BUYER" | "ADVOCATE" | "SURVEYOR" | "SYSTEM";

export interface AuditEntry {
  at: string;
  actor: AuditActor;
  action: string;
  detail: string;
}

/* ───────────────────────── Plot intelligence ───────────────────────── */

/**
 * Status of a person in the seller's family tree.
 * - ON_RECORD: name is on the current Record of Rights.
 * - VERIFIED: rights traced and released/settled by a registered or certified instrument.
 * - MISSING_RELEASE: has a legal claim (Class-I heir / co-owner) but no release deed
 *   (Hakka Sod Patra) or consent on record — the buyer's biggest hidden risk.
 * - DECEASED: predecessor in title; rights devolved.
 * - ENTITY: company / LLP / firm (no succession).
 */
export type HeirStatus = "ON_RECORD" | "VERIFIED" | "MISSING_RELEASE" | "DECEASED" | "ENTITY";

export interface FamilyNode {
  id: string;
  name: string;
  relation: Localized;
  /** Parent node in the tree (generation above). */
  parentId?: string;
  /** Rendered beside this node (spouse / partner). */
  spouseOf?: string;
  status: HeirStatus;
  /** Share on the Record of Rights, when the person is on it. */
  share?: string;
  /** Evidence: mutation / deed / court reference. */
  evidence?: string;
  note?: Localized;
}

export interface Encroachment {
  /** Index of the polygon edge (vertex i → i+1) that has moved inward. */
  edge: number;
  /** Inward depth in metres. */
  depthM: number;
  by: Localized;
}

export interface BoundaryIntel {
  /** Source of the ground boundary shown in the 3D twin. */
  groundSource: Localized;
  encroachments: Encroachment[];
  /** Approximate terrain relief across the parcel, metres (drives the 3D mesh). */
  reliefM: number;
}

export type HazardStatus = "CLEAR" | "WATCH" | "AFFECTED";

export interface HazardOverlay {
  id: "RING_ROAD" | "FLOOD" | "RESERVATION";
  name: Localized;
  /** Shortest distance from the parcel boundary, metres (0 = intersects). */
  distanceM: number;
  /** Statutory / planning buffer that applies, metres. */
  bufferM: number;
  /** Compass bearing from the parcel to the feature, degrees. */
  bearingDeg: number;
  status: HazardStatus;
  source: string;
  note: Localized;
}

export interface PlotIntel {
  recordId: string;
  familyTree: FamilyNode[];
  boundary: BoundaryIntel;
  hazards: HazardOverlay[];
  appreciation: { score: number; drivers: Localized[]; drags: Localized[] };
}
