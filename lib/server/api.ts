import "server-only";
import { errorResponse, json } from "@/lib/api/http";
import { IntegrationError } from "@/lib/server/env";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { getSession, type Session } from "@/lib/server/auth/session";
import { normaliseIndianMobile, type Role } from "@/lib/auth/shared";
import type { Order } from "@/lib/types/domain";

export class HttpError extends Error {
  constructor(message: string, public status: number, public headers: Record<string, string> = {}) {
    super(message);
  }
}

/** Wrap a route handler: maps known errors to clean JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, { status: err.status, headers: err.headers });
      if (err instanceof IntegrationError) {
        console.error("[integration]", err.message);
        return json({ error: err.status === 503 ? err.message : "An upstream service failed. Please try again." }, err.status);
      }
      return errorResponse(err);
    }
  };
}

export async function limit(req: Request, bucket: Parameters<typeof rateLimit>[0], key = clientIp(req)) {
  const r = await rateLimit(bucket, key);
  if (!r.ok) throw new HttpError("Too many requests. Please wait and try again.", 429, { "Retry-After": String(r.retryAfterSec) });
}

export async function requireSession(roles?: readonly Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError("Please log in first", 401);
  if (roles && !roles.includes(s.role)) throw new HttpError("You don't have access to this", 403);
  return s;
}

/** Buyers may only touch their own orders; back-office roles may touch any. */
export function assertCanAccessOrder(s: Session, order: Order) {
  if (s.role !== "BUYER") return;
  if (normaliseIndianMobile(order.buyer.phone) !== s.phone) throw new HttpError("Order not found", 404);
}
