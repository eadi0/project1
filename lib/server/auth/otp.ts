import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { authSecret, env, integrations, IntegrationError } from "@/lib/server/env";
import { kv } from "@/lib/server/redis";
import * as msg91 from "@/lib/server/notify/msg91";
import { db, schema } from "@/lib/server/db/client";
import { roleForPhone, type Session } from "./session";

const TTL = 5 * 60;
const MAX_ATTEMPTS = 5;

const hash = (phone: string, code: string) => createHmac("sha256", authSecret()).update(`${phone}:${code}`).digest("hex");

/**
 * Send a 6-digit login code by SMS. With MSG91 keys, MSG91 generates and checks
 * the code. Without them (local dev only) the code is printed in the server log.
 */
export async function startOtp(phone: string): Promise<{ demo: boolean }> {
  await kv.del(`otp:tries:${phone}`);
  if (integrations.smsOtp) {
    await msg91.sendOtp(phone);
    return { demo: false };
  }
  if (env.NODE_ENV === "production") throw new IntegrationError("SMS login is not set up yet (MSG91 keys missing)", 503);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await kv.set(`otp:${phone}`, hash(phone, code), TTL);
  console.info(`[auth:demo] OTP for ${phone}: ${code}`);
  return { demo: true };
}

/** Check the code; on success return the session for this user (creating the user row if needed). */
export async function finishOtp(phone: string, code: string): Promise<Session | null> {
  const triesKey = `otp:tries:${phone}`;
  const tries = ((await kv.get<number>(triesKey)) ?? 0) + 1;
  await kv.set(triesKey, tries, TTL);
  if (tries > MAX_ATTEMPTS) return null;

  let ok = false;
  if (integrations.smsOtp) {
    ok = await msg91.verifyOtp(phone, code);
  } else {
    const stored = await kv.get<string>(`otp:${phone}`);
    const given = hash(phone, code);
    ok = Boolean(stored) && timingSafeEqual(Buffer.from(stored!), Buffer.from(given));
  }
  if (!ok) return null;
  await Promise.all([kv.del(`otp:${phone}`), kv.del(triesKey)]);

  const role = roleForPhone(phone);
  const d = db();
  if (!d) return { sub: phone, phone, role };

  const [user] = await d
    .insert(schema.users)
    .values({ phone, role, lastLoginAt: new Date() })
    .onConflictDoUpdate({ target: schema.users.phone, set: { lastLoginAt: new Date() } })
    .returning();
  // Env allow-lists can promote a user, never demote one set in the DB.
  const effective = role !== "BUYER" && user.role === "BUYER" ? role : user.role;
  if (effective !== user.role) await d.update(schema.users).set({ role: effective }).where(eq(schema.users.id, user.id));
  return { sub: user.id, phone, role: effective };
}
