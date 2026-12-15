import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { handle, HttpError, limit } from "@/lib/server/api";
import { finishOtp } from "@/lib/server/auth/otp";
import { setSessionCookie } from "@/lib/server/auth/session";
import { normaliseIndianMobile } from "@/lib/auth/shared";

const Body = z.object({ phone: z.string().max(20), code: z.string().regex(/^\d{4,6}$/) });

/** POST /api/auth/otp/verify — check the code and start a session (HttpOnly cookie). */
export const POST = handle(async (req: Request) => {
  const body = Body.parse(await readJson(req, 1024));
  const phone = normaliseIndianMobile(body.phone);
  if (!phone) throw new HttpError("Enter a valid mobile number", 400);
  await limit(req, "otpVerify");
  const session = await finishOtp(phone, body.code);
  if (!session) throw new HttpError("That code is wrong or has expired", 401);
  await setSessionCookie(session);
  return json({ ok: true, user: { phone: session.phone, role: session.role } });
});
