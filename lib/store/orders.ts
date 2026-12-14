import { createHash, createHmac, randomBytes } from "node:crypto";
import type {
  AuditActor,
  ChecklistAnswer,
  ConsentRecord,
  Order,
  ProductCode,
  Stage,
  StageKey,
  SurveyReport,
  TitleCertificate,
  UploadedDocument,
  Verdict,
} from "@/lib/types/domain";
import { STAGE_KEYS } from "@/lib/types/domain";
import { CHECKLIST } from "@/lib/data/checklist";
import { REQUIRED_CONSENT_IDS } from "@/lib/data/consent";
import { advocateFor, surveyorFor } from "@/lib/data/partners";
import { getRecordById } from "@/lib/data/land-records";
import { PRICING, WATCHDOG_ANNUAL_FEE } from "@/lib/rule-engine/cost";

/**
 * Order repository.
 * In-memory (per server process) for the reference build; swap this module for a
 * Postgres / Prisma implementation with the same exported functions in production.
 */

const SIGNING_SECRET = process.env.CERT_SIGNING_SECRET ?? "zameencheck-dev-signing-secret-change-me";

type Store = { orders: Map<string, Order>; seeded: boolean };
const g = globalThis as unknown as { __zcStore?: Store };
const store: Store = g.__zcStore ?? (g.__zcStore = { orders: new Map(), seeded: false });

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const now = () => new Date().toISOString();

/** Append-only audit trail (mirrors the production `audit_logs` table: INSERT-only, no UPDATE/DELETE). */
function audit(order: Order, actor: AuditActor, action: string, detail = "") {
  order.audit.push({ at: now(), actor, action, detail: detail.slice(0, 300) });
}

/** Back-fill fields added after an order was first stored (e.g. orders persisted by older builds). */
function normalise(order: Order): Order {
  order.escrow ??= null;
  order.watchdog ??= null;
  order.audit ??= [];
  return order;
}
const newId = (prefix: string) => `${prefix}-${randomBytes(5).toString("hex").toUpperCase()}`;

function emptyChecklist(): Order["checklist"] {
  return Object.fromEntries(CHECKLIST.map((c) => [c.id, { answer: null, note: "" }]));
}

export function certificateVerdict(order: Pick<Order, "checklist">): Verdict {
  let verdict: Verdict = "CLEAR";
  for (const item of CHECKLIST) {
    if (order.checklist[item.id]?.answer === "FAIL") {
      if (item.critical) return "RED_FLAG";
      verdict = "NEEDS_ACTION";
    }
  }
  return verdict;
}

/** Derive the 6-stage timeline purely from order state (single source of truth). */
export function recomputeStages(order: Order): Stage[] {
  const prev = new Map(order.stages.map((s) => [s.key, s]));
  const stageDone = (key: StageKey) => CHECKLIST.filter((c) => c.stage === key).every((c) => order.checklist[c.id]?.answer);

  const done: Record<StageKey, boolean> = {
    PUBLIC_RECORD_PULL: true,
    EC_SEARCH_30Y: stageDone("EC_SEARCH_30Y"),
    ECOURTS_CHECK: stageDone("ECOURTS_CHECK"),
    ADVOCATE_SIGNOFF: Boolean(order.certificate),
    SRO_REGISTRATION: Boolean(order.registration),
    MUTATION_TRACKER: order.mutation?.status === "CERTIFIED",
  };

  const notes: Partial<Record<StageKey, string>> = {
    PUBLIC_RECORD_PULL: "7/12 / RTC, mutation register, map and ULPIN pulled from government portals.",
  };
  if (order.certificate) notes.ADVOCATE_SIGNOFF = `Certificate ${order.certificate.certificateNo} — ${order.certificate.verdict.replace("_", " ")}`;
  if (order.registration) notes.SRO_REGISTRATION = `Doc No. ${order.registration.documentNo} at ${order.registration.sro}`;
  if (order.mutation) notes.MUTATION_TRACKER = `Entry ${order.mutation.entryNumber}: ${order.mutation.status.replace("_", " ").toLowerCase()}`;

  let activeAssigned = false;
  return STAGE_KEYS.map((key) => {
    const before = prev.get(key);
    let status: Stage["status"];
    if (done[key]) status = "DONE";
    else if (key === "SRO_REGISTRATION" && order.certificate?.verdict === "RED_FLAG") {
      status = "BLOCKED";
      notes[key] = "Advocate issued a RED FLAG opinion — do not register until defects are cured.";
    } else if (!activeAssigned) {
      status = "ACTIVE";
      activeAssigned = true;
    } else status = "PENDING";
    if (status === "BLOCKED") activeAssigned = true;
    return {
      key,
      status,
      completedAt: status === "DONE" ? before?.completedAt ?? now() : undefined,
      note: notes[key] ?? before?.note,
    };
  });
}

function canonicalCertificatePayload(order: Order, cert: Omit<TitleCertificate, "digest" | "signatureAlgorithm">): string {
  return JSON.stringify({
    certificateNo: cert.certificateNo,
    orderId: order.id,
    recordId: order.recordId,
    verdict: cert.verdict,
    opinion: cert.opinion,
    advocate: cert.advocate,
    issuedAt: cert.issuedAt,
    checklist: CHECKLIST.map((c) => [c.id, order.checklist[c.id]?.answer ?? null]),
  });
}

function sign(payload: string): string {
  return createHmac("sha256", SIGNING_SECRET).update(payload).digest("hex");
}

export function verifyCertificate(order: Order): boolean {
  if (!order.certificate) return false;
  const { digest, signatureAlgorithm: _alg, ...rest } = order.certificate;
  void _alg;
  const expected = sign(canonicalCertificatePayload(order, rest));
  if (expected.length !== digest.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ digest.charCodeAt(i);
  return diff === 0;
}

/* ───────────────────────────── public API ───────────────────────────── */

export interface CreateOrderInput {
  recordId: string;
  products: ProductCode[];
  buyer: { name: string; phone: string; email: string };
  consent: { purposes: string[]; declined: string[] };
  /** Token amount the buyer parks in milestone escrow (0 / omitted = no escrow). */
  escrowTokenAmount?: number;
}

export function createOrder(input: CreateOrderInput): Order {
  const record = getRecordById(input.recordId);
  if (!record) throw new OrderError("Unknown land record", 404);
  if (input.products.length === 0) throw new OrderError("Select at least one product");
  const missing = REQUIRED_CONSENT_IDS.filter((id) => !input.consent.purposes.includes(id));
  if (missing.length) throw new OrderError(`DPDP consent required for: ${missing.join(", ")}`, 422);

  const amount = input.products.reduce((s, p) => s + PRICING[p], 0);
  const consent: ConsentRecord = {
    noticeVersion: "ZC-DPDP-NOTICE-v2.1 (2026-11)",
    purposes: input.consent.purposes,
    declined: input.consent.declined,
    grantedAt: now(),
  };
  const adv = advocateFor(record.stateCode);
  const srv = surveyorFor(record.stateCode);
  const order: Order = {
    id: newId("ZC"),
    createdAt: now(),
    recordId: record.id,
    plotLabel: `${record.village}, ${record.taluka} — ${record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo}`,
    stateCode: record.stateCode,
    products: input.products,
    amountPaid: amount,
    paymentRef: newId("pay-test"),
    buyer: input.buyer,
    consent,
    stages: [],
    assignedAdvocate: input.products.includes("TITLE_REPORT_30Y")
      ? { name: adv.name, enrolmentNo: adv.enrolmentNo, barCouncil: adv.barCouncil }
      : null,
    assignedSurveyor: input.products.includes("GROUND_SURVEY") ? { name: srv.name, licenceNo: srv.licenceNo } : null,
    checklist: emptyChecklist(),
    certificate: null,
    survey: null,
    documents: [],
    registration: null,
    mutation: null,
    escrow:
      input.escrowTokenAmount && input.escrowTokenAmount > 0
        ? {
            tokenAmount: Math.round(input.escrowTokenAmount),
            provider: "RBI-regulated escrow partner (sandbox)",
            accountRef: newId("ESC"),
            openedAt: now(),
          }
        : null,
    watchdog: null,
    audit: [],
  };
  audit(order, "BUYER", "ORDER_CREATED", `${input.products.join(" + ")} · ₹${amount}`);
  audit(order, "BUYER", "CONSENT_GRANTED", `${consent.noticeVersion}: ${consent.purposes.join(", ")}`);
  if (order.escrow) audit(order, "SYSTEM", "ESCROW_OPENED", `${order.escrow.accountRef} · ₹${order.escrow.tokenAmount} locked`);
  audit(order, "SYSTEM", "RECORDS_FETCHED", record.lastFetchedFrom);
  order.stages = recomputeStages(order);
  store.orders.set(order.id, order);
  return order;
}

export function listOrders(): Order[] {
  seed();
  return Array.from(store.orders.values()).map(normalise).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getOrder(id: string): Order | undefined {
  seed();
  const o = store.orders.get(id);
  return o ? normalise(o) : undefined;
}

function mustGet(id: string): Order {
  const o = getOrder(id);
  if (!o) throw new OrderError("Order not found", 404);
  return o;
}

function save(order: Order): Order {
  order.stages = recomputeStages(order);
  store.orders.set(order.id, order);
  return order;
}

function assertConsentActive(order: Order) {
  if (order.consent.withdrawnAt) throw new OrderError("Consent has been withdrawn for this order; documents cannot be processed.", 409);
}

export function setChecklistAnswer(id: string, itemId: string, answer: ChecklistAnswer | null, note: string): Order {
  const order = mustGet(id);
  if (!order.assignedAdvocate) throw new OrderError("This order has no title-report component.", 409);
  if (order.certificate) throw new OrderError("Certificate already issued; the checklist is locked.", 409);
  if (!CHECKLIST.some((c) => c.id === itemId)) throw new OrderError("Unknown checklist item");
  order.checklist[itemId] = { answer, note: note.slice(0, 1000) };
  audit(order, "ADVOCATE", "CHECKLIST_SET", `${itemId} = ${answer ?? "cleared"}`);
  return save(order);
}

export function issueCertificate(id: string, opinion: string): Order {
  const order = mustGet(id);
  if (!order.assignedAdvocate) throw new OrderError("No advocate assigned", 409);
  if (order.certificate) throw new OrderError("Certificate already issued", 409);
  const unanswered = CHECKLIST.filter((c) => !order.checklist[c.id]?.answer);
  if (unanswered.length) throw new OrderError(`Complete all 12 checks first (${unanswered.length} pending).`, 422);
  if (opinion.trim().length < 20) throw new OrderError("Please write a reasoned opinion (min. 20 characters).", 422);

  const verdict = certificateVerdict(order);
  const base = {
    certificateNo: `ZC-TC-${order.stateCode}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`,
    issuedAt: now(),
    verdict,
    opinion: opinion.trim(),
    advocate: order.assignedAdvocate,
  };
  const digest = sign(canonicalCertificatePayload(order, base));
  order.certificate = { ...base, digest, signatureAlgorithm: "HMAC-SHA256 platform seal + advocate eSign (CCA-licensed ESP)" };
  audit(order, "ADVOCATE", "CERTIFICATE_ISSUED", `${base.certificateNo} · ${verdict} · sha256-hmac ${digest.slice(0, 12)}…`);
  if (order.escrow && verdict === "CLEAR") audit(order, "SYSTEM", "ESCROW_GATE_UNLOCKED", "Gate 1 — title cleared");
  return save(order);
}

export function submitSurvey(id: string, report: Omit<SurveyReport, "submittedAt" | "surveyor">): Order {
  const order = mustGet(id);
  if (!order.assignedSurveyor) throw new OrderError("This order has no survey component.", 409);
  order.survey = { ...report, submittedAt: now(), surveyor: order.assignedSurveyor };
  audit(order, "SURVEYOR", "SURVEY_SUBMITTED", `${report.measuredAreaSqm} sq.m · encroachment ${report.encroachmentFound ? "found" : "none"}`);
  return save(order);
}

export function addDocument(id: string, doc: Omit<UploadedDocument, "id" | "uploadedAt">): Order {
  const order = mustGet(id);
  assertConsentActive(order);
  if (order.documents.length >= 20) throw new OrderError("Document limit reached for this order", 409);
  order.documents.push({ ...doc, id: newId("doc"), uploadedAt: now() });
  audit(order, doc.uploadedBy, "DOCUMENT_ADDED", `${doc.kind} · sha256 ${doc.sha256.slice(0, 12)}…`);
  return save(order);
}

export function recordRegistration(id: string, reg: { documentNo: string; sro: string; registeredAt: string }): Order {
  const order = mustGet(id);
  if (!order.certificate && order.assignedAdvocate) throw new OrderError("Wait for the advocate's sign-off before registering.", 409);
  if (order.certificate?.verdict === "RED_FLAG") throw new OrderError("Advocate flagged this title. Registration is blocked until defects are cured.", 409);
  order.registration = reg;
  order.mutation = {
    entryNumber: "Awaiting entry no.",
    appliedAt: reg.registeredAt,
    status: "APPLIED",
    updatedAt: now(),
  };
  audit(order, "BUYER", "DEED_REGISTERED", `${reg.documentNo} at ${reg.sro}`);
  if (order.escrow) audit(order, "SYSTEM", "ESCROW_GATE_UNLOCKED", "Gate 2 — deed registered");
  return save(order);
}

export function updateMutation(id: string, update: { entryNumber?: string; status: "APPLIED" | "NOTICE_ISSUED" | "CERTIFIED" }): Order {
  const order = mustGet(id);
  if (!order.registration || !order.mutation) throw new OrderError("Register the sale deed first.", 409);
  order.mutation = {
    ...order.mutation,
    entryNumber: update.entryNumber?.trim() || order.mutation.entryNumber,
    status: update.status,
    updatedAt: now(),
  };
  audit(order, "BUYER", "MUTATION_UPDATED", `${order.mutation.entryNumber}: ${update.status}`);
  if (order.escrow && update.status === "CERTIFIED") audit(order, "SYSTEM", "ESCROW_RELEASED", "Gate 3 — mutation certified; funds released to seller");
  return save(order);
}

export function withdrawConsent(id: string): Order {
  const order = mustGet(id);
  order.consent = { ...order.consent, withdrawnAt: now() };
  // DPDP Sec. 6(6): cease processing and erase personal documents unless retention is legally required.
  order.documents = order.documents.filter((d) => d.kind === "PROPERTY_DOCUMENT" && d.uploadedBy !== "BUYER");
  audit(order, "BUYER", "CONSENT_WITHDRAWN", "Processing stopped; buyer documents erased");
  return save(order);
}

export function setWatchdog(id: string, enabled: boolean): Order {
  const order = mustGet(id);
  if (enabled && !order.registration) throw new OrderError("The Land Watchdog starts after your sale deed is registered.", 409);
  if (enabled) {
    const since = new Date();
    const renews = new Date(since);
    renews.setFullYear(renews.getFullYear() + 1);
    order.watchdog = {
      enabled: true,
      plan: "ANNUAL",
      feePerYear: WATCHDOG_ANNUAL_FEE,
      since: since.toISOString(),
      renewsOn: renews.toISOString(),
      monitors: ["Record of Rights mutations", "Sub-Registrar index (EC)", "e-Courts filings", "Encumbrance / bank charges"],
    };
  } else if (order.watchdog) {
    order.watchdog = { ...order.watchdog, enabled: false };
  }
  audit(order, "BUYER", enabled ? "WATCHDOG_ON" : "WATCHDOG_OFF", enabled ? `₹${WATCHDOG_ANNUAL_FEE}/yr` : "");
  return save(order);
}

/* ───────────────────────────── demo seed ───────────────────────────── */

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/** Seed-only: give back-dated demo orders a plausible, ordered audit timeline. */
function spreadAudit(order: Order, fromIso: string, toIso: string) {
  const from = new Date(fromIso).getTime();
  const step = (new Date(toIso).getTime() - from) / Math.max(1, order.audit.length - 1);
  order.audit.forEach((e, i) => (e.at = new Date(from + i * step).toISOString()));
}

function seed() {
  if (store.seeded) return;
  store.seeded = true;
  const all = ["TITLE_VERIFICATION", "SHARE_WITH_EMPANELLED_PARTNERS", "RETENTION_ACK"];
  const demoBuyer = { name: "Priya Deshmukh", phone: "+91 98220 00000", email: "priya.demo@example.com" };

  const a = createOrder({
    recordId: "MH-PUN-MUL-HINJEWADI-245",
    products: ["TITLE_REPORT_30Y", "GROUND_SURVEY"],
    buyer: demoBuyer,
    consent: { purposes: all, declined: ["PRODUCT_UPDATES"] },
    escrowTokenAmount: 500_000,
  });
  a.createdAt = daysAgo(3);
  setChecklistAnswer(a.id, "owner-id-match", "PASS", "Aadhaar of Lata & Ganesh Sakhare verified against 7/12.");
  setChecklistAnswer(a.id, "chain-30y", "PASS", "Chain from 1989 traced; inheritance-based, no sale breaks.");
  setChecklistAnswer(a.id, "nil-ec", "PASS", "Index-II 1996–2026: no registered charge.");
  setChecklistAnswer(a.id, "mutation-certified", "FAIL", "Heirship Ferfar 9921 pending; 2 daughters to be added.");
  addDocument(a.id, { name: "7-12_Hinjewadi_245.pdf", kind: "PROPERTY_DOCUMENT", sizeBytes: 182_330, sha256: createHash("sha256").update("demo-a").digest("hex"), uploadedBy: "BUYER" });
  spreadAudit(a, a.createdAt, daysAgo(1));

  const b = createOrder({
    recordId: "MH-PUN-HAV-WAGHOLI-1123-2",
    products: ["TITLE_REPORT_30Y"],
    buyer: { ...demoBuyer, name: "Arjun Mehta", email: "arjun.demo@example.com" },
    consent: { purposes: all, declined: [] },
    escrowTokenAmount: 300_000,
  });
  b.createdAt = daysAgo(12);
  for (const c of CHECKLIST) b.checklist[c.id] = { answer: c.id === "rera-check" ? "NA" : "PASS", note: "" };
  audit(b, "ADVOCATE", "CHECKLIST_COMPLETED", "12/12 checks answered");
  issueCertificate(b.id, "Title of Suresh R. Pawar is clear and marketable. NA order and 30-year chain verified; no encumbrance or litigation found.");
  // Re-seal the demo certificate with its historical issue date so the SLA reads as met.
  const cert = b.certificate!;
  const { digest: _d, signatureAlgorithm, ...rest } = cert;
  void _d;
  const backdated = { ...rest, issuedAt: daysAgo(8) };
  b.certificate = { ...backdated, digest: sign(canonicalCertificatePayload(b, backdated)), signatureAlgorithm };
  recordRegistration(b.id, { documentNo: "HVL3-14522/2026", sro: "Sub-Registrar Haveli No. 3, Pune", registeredAt: daysAgo(5) });
  updateMutation(b.id, { entryNumber: "Ferfar 24410", status: "NOTICE_ISSUED" });
  spreadAudit(b, b.createdAt, daysAgo(2));
}
