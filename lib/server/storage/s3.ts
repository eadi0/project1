import "server-only";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env, IntegrationError } from "@/lib/server/env";

/**
 * Deeds, 7/12 extracts, ID proofs and survey sketches go to a PRIVATE S3 bucket in
 * ap-south-1 (Mumbai) with KMS encryption. Browsers upload/download directly with
 * short-lived presigned URLs; the app server never proxies the file.
 *
 * Bucket setup: Block all public access ON, default encryption SSE-KMS, versioning ON,
 * CORS allowing PUT/GET from your domain only.
 */
const g = globalThis as unknown as { __zcS3?: S3Client };

function s3() {
  if (!env.S3_BUCKET_DOCUMENTS || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) throw new IntegrationError("S3 storage is not configured", 503);
  return (g.__zcS3 ??= new S3Client({
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
  }));
}

export const ALLOWED_TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" } as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export async function presignUpload(input: { orderId: string; kind: string; contentType: keyof typeof ALLOWED_TYPES; sizeBytes: number; sha256: string }) {
  const key = `orders/${input.orderId}/${input.kind.toLowerCase()}/${randomUUID()}.${ALLOWED_TYPES[input.contentType]}`;
  const url = await getSignedUrl(
    s3(),
    new PutObjectCommand({
      Bucket: env.S3_BUCKET_DOCUMENTS,
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.sizeBytes,
      ChecksumSHA256: Buffer.from(input.sha256, "hex").toString("base64"),
      ServerSideEncryption: env.S3_KMS_KEY_ID ? "aws:kms" : "AES256",
      SSEKMSKeyId: env.S3_KMS_KEY_ID,
    }),
    { expiresIn: 300 },
  );
  return { key, url, expiresIn: 300 };
}

export function presignDownload(key: string, expiresIn = 120) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: env.S3_BUCKET_DOCUMENTS, Key: key }), { expiresIn });
}

/** DPDP erasure: delete a stored document. */
export async function deleteObject(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET_DOCUMENTS, Key: key }));
}
