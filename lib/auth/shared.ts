/** Shared between proxy.ts (no server-only import allowed there) and server code. */
export const SESSION_COOKIE = "zc_session";
export const ROLES = ["BUYER", "ADVOCATE", "SURVEYOR", "STAFF", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];
/** Roles allowed into /admin. */
export const BACK_OFFICE_ROLES: readonly Role[] = ["ADVOCATE", "STAFF", "ADMIN"];

/** Normalise an Indian mobile number to E.164 (+91XXXXXXXXXX). Returns null if invalid. */
export function normaliseIndianMobile(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}
