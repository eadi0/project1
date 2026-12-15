import { NextResponse, type NextRequest } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { SESSION_COOKIE } from "@/lib/auth/shared";

/**
 * Runs before every matched request (Next.js 16 "proxy", formerly middleware).
 *  1. Global API rate limit per IP (Upstash; skipped when Redis isn't configured).
 *     Sensitive routes (OTP, uploads) have tighter limits inside their handlers.
 *  2. Optimistic gate for /admin: no session cookie → login page.
 *     The page itself re-checks the signed session and role.
 */
const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
const limiter = url && token ? new Ratelimit({ redis: new Redis({ url, token }), limiter: Ratelimit.slidingWindow(120, "1 m"), prefix: "zc:rl:edge" }) : null;

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin") && !req.cookies.has(SESSION_COOKIE)) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (limiter && pathname.startsWith("/api/") && !pathname.endsWith("/webhook")) {
    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    try {
      const r = await limiter.limit(ip);
      if (!r.success) {
        return NextResponse.json(
          { error: "Too many requests. Please slow down." },
          { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((r.reset - Date.now()) / 1000))) } },
        );
      }
    } catch {
      // Fail open: a Redis hiccup must not take the site down.
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/admin/:path*"],
};
