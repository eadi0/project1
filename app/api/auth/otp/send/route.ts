import { z } from "zod";
import { json, readJson } from "@/lib/api/http";
import { handle, HttpError, limit } from "@/lib/server/api";
import { startOtp } from "@/lib/server/auth/otp";
import { normaliseIndianMobile } from "@/lib/auth/shared";

const Body = z.object({ phone: z.string().max(20) });

/** POST /api/auth/otp/send — text a 6-digit login code to an Indian mobile number. */
export const POST = handle(async (req: Request) => {
  const { phone: raw } = Body.parse(await readJson(req, 1024));
  const phone = normaliseIndianMobile(raw);
  if (!phone) throw new HttpError("Enter a valid 10-digit Indian mobile number", 400);
  await limit(req, "otpSend");
  await limit(req, "otpSend", phone);
  const { demo } = await startOtp(phone);
  return json({ ok: true, demo });
});
