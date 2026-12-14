import { z } from "zod";
import { errorResponse, json, readJson } from "@/lib/api/http";
import {
  addDocument,
  getOrder,
  issueCertificate,
  recordRegistration,
  setChecklistAnswer,
  setWatchdog,
  submitSurvey,
  updateMutation,
  verifyCertificate,
  withdrawConsent,
} from "@/lib/store/orders";

type Ctx = { params: Promise<{ id: string }> };

const Action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SET_CHECKLIST"),
    itemId: z.string().max(60),
    answer: z.enum(["PASS", "FAIL", "NA"]).nullable(),
    note: z.string().max(1000).default(""),
  }),
  z.object({ action: z.literal("ISSUE_CERTIFICATE"), opinion: z.string().max(4000) }),
  z.object({
    action: z.literal("SUBMIT_SURVEY"),
    measuredAreaSqm: z.number().positive().max(1e8),
    boundaryMatch: z.boolean(),
    encroachmentFound: z.boolean(),
    accessRoad: z.boolean(),
    remarks: z.string().max(2000),
  }),
  z.object({
    action: z.literal("ADD_DOCUMENT"),
    name: z.string().trim().min(1).max(160),
    kind: z.enum(["ID_PROOF", "PROPERTY_DOCUMENT", "SURVEY_SKETCH", "OTHER"]),
    sizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    uploadedBy: z.enum(["BUYER", "ADVOCATE", "SURVEYOR"]),
  }),
  z.object({
    action: z.literal("RECORD_REGISTRATION"),
    documentNo: z.string().trim().min(3).max(60),
    sro: z.string().trim().min(3).max(120),
    registeredAt: z.string().datetime(),
  }),
  z.object({
    action: z.literal("UPDATE_MUTATION"),
    entryNumber: z.string().max(60).optional(),
    status: z.enum(["APPLIED", "NOTICE_ISSUED", "CERTIFIED"]),
  }),
  z.object({ action: z.literal("WITHDRAW_CONSENT") }),
  z.object({ action: z.literal("SET_WATCHDOG"), enabled: z.boolean() }),
]);

/** GET /api/orders/:id — order + certificate signature verification. */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const order = getOrder(id);
  if (!order) return json({ error: "Order not found" }, 404);
  return json({ order, certificateValid: order.certificate ? verifyCertificate(order) : null });
}

/** PATCH /api/orders/:id — workflow actions from buyer and partner portals. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const a = Action.parse(await readJson(req));
    let order;
    switch (a.action) {
      case "SET_CHECKLIST":
        order = setChecklistAnswer(id, a.itemId, a.answer, a.note);
        break;
      case "ISSUE_CERTIFICATE":
        order = issueCertificate(id, a.opinion);
        break;
      case "SUBMIT_SURVEY":
        order = submitSurvey(id, {
          measuredAreaSqm: a.measuredAreaSqm,
          boundaryMatch: a.boundaryMatch,
          encroachmentFound: a.encroachmentFound,
          accessRoad: a.accessRoad,
          remarks: a.remarks,
        });
        break;
      case "ADD_DOCUMENT":
        order = addDocument(id, { name: a.name, kind: a.kind, sizeBytes: a.sizeBytes, sha256: a.sha256, uploadedBy: a.uploadedBy });
        break;
      case "RECORD_REGISTRATION":
        order = recordRegistration(id, { documentNo: a.documentNo, sro: a.sro, registeredAt: a.registeredAt });
        break;
      case "UPDATE_MUTATION":
        order = updateMutation(id, { entryNumber: a.entryNumber, status: a.status });
        break;
      case "WITHDRAW_CONSENT":
        order = withdrawConsent(id);
        break;
      case "SET_WATCHDOG":
        order = setWatchdog(id, a.enabled);
        break;
    }
    return json({ order, certificateValid: order.certificate ? verifyCertificate(order) : null });
  } catch (err) {
    return errorResponse(err);
  }
}
