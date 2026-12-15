import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { assertCanAccessOrder, handle, HttpError, limit, requireSession } from "@/lib/server/api";
import { getOrder } from "@/lib/store/orders";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, presignUpload } from "@/lib/server/storage/s3";

const Body = z.object({
  orderId: z.string().min(1).max(40),
  kind: z.enum(["ID_PROOF", "PROPERTY_DOCUMENT", "SURVEY_SKETCH", "OTHER"]),
  contentType: z.enum(Object.keys(ALLOWED_TYPES) as [keyof typeof ALLOWED_TYPES, ...(keyof typeof ALLOWED_TYPES)[]]),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

/**
 * POST /api/uploads/presign — get a 5-minute URL to upload one deed / ID / sketch
 * straight to the private S3 bucket. Blocked once DPDP consent is withdrawn.
 * After the PUT succeeds, record it with PATCH /api/orders/:id { action: "ADD_DOCUMENT", ... }.
 */
export const POST = handle(async (req: Request) => {
  const s = await requireSession();
  await limit(req, "upload", s.sub);
  const b = Body.parse(await readJson(req, 2048));
  const order = getOrder(b.orderId);
  if (!order) throw new HttpError("Order not found", 404);
  assertCanAccessOrder(s, order);
  if (order.consent.withdrawnAt || !order.consent.purposes.includes("TITLE_VERIFICATION")) {
    throw new HttpError("Uploads are disabled because consent for this order is not active", 403);
  }
  const res = await presignUpload(b);
  return json({ ...res, headers: { "Content-Type": b.contentType, "x-amz-checksum-sha256": Buffer.from(b.sha256, "hex").toString("base64") } });
});
