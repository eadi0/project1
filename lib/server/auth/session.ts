import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { authSecret, env } from "@/lib/server/env";
import { ROLES, SESSION_COOKIE, type Role } from "@/lib/auth/shared";

export interface Session {
  sub: string; // user id (DB uuid, or the phone number in demo mode)
  phone: string;
  role: Role;
}

const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export async function createSessionToken(s: Session): Promise<string> {
  return new SignJWT({ phone: s.phone, role: s.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.sub)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .setIssuer("zameencheck")
    .sign(authSecret());
}

export async function readSessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, authSecret(), { issuer: "zameencheck", algorithms: ["HS256"] });
    const role = ROLES.find((r) => r === payload.role);
    if (!payload.sub || typeof payload.phone !== "string" || !role) return null;
    return { sub: payload.sub, phone: payload.phone, role };
  } catch {
    return null;
  }
}

export async function setSessionCookie(s: Session) {
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(s), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Current user in a Server Component / Route Handler. */
export async function getSession(): Promise<Session | null> {
  return readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Role from the phone allow-lists in env (until roles are managed in the admin UI). */
export function roleForPhone(phone: string): Role {
  const has = (list?: string) => (list ?? "").split(",").map((p) => p.trim()).filter(Boolean).includes(phone);
  if (has(env.ADMIN_PHONES)) return "ADMIN";
  if (has(env.STAFF_PHONES)) return "STAFF";
  if (has(env.ADVOCATE_PHONES)) return "ADVOCATE";
  return "BUYER";
}
