import { eq } from "drizzle-orm";
import { json } from "@/lib/api/http";
import { handle, limit, requireSession } from "@/lib/server/api";
import { startKyc } from "@/lib/server/kyc/digio";
import { db, schema } from "@/lib/server/db/client";

/**
 * POST /api/kyc/start — begin DigiLocker / Aadhaar eKYC with Digio for the
 * logged-in user. The browser opens Digio's web SDK with the returned values.
 */
export const POST = handle(async (req: Request) => {
  const s = await requireSession();
  await limit(req, "api", s.sub);
  const r = await startKyc({ phoneOrEmail: s.phone.replace(/^\+91/, ""), reference: s.sub });
  const d = db();
  if (d) await d.update(schema.users).set({ kycStatus: "REQUESTED", kycRequestId: r.id }).where(eq(schema.users.phone, s.phone));
  return json({ requestId: r.id, accessToken: r.access_token?.id ?? null, identifier: s.phone.replace(/^\+91/, "") });
});
