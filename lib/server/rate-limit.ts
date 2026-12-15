import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/server/redis";

type Bucket = "api" | "otpSend" | "otpVerify" | "upload";

const LIMITS: Record<Bucket, { tokens: number; window: `${number} ${"s" | "m" | "h"}` }> = {
  api: { tokens: 120, window: "1 m" },
  otpSend: { tokens: 3, window: "10 m" },
  otpVerify: { tokens: 10, window: "10 m" },
  upload: { tokens: 30, window: "1 h" },
};

const g = globalThis as unknown as { __zcRl?: Partial<Record<Bucket, Ratelimit>>; __zcMemRl?: Map<string, number[]> };

function windowMs(w: string) {
  const [n, unit] = w.split(" ");
  return Number(n) * (unit === "s" ? 1000 : unit === "m" ? 60_000 : 3_600_000);
}

/**
 * Sliding-window rate limit. Uses Upstash in production; an in-memory window
 * otherwise (per server instance, good enough for local dev).
 */
export async function rateLimit(bucket: Bucket, id: string): Promise<{ ok: boolean; retryAfterSec: number }> {
  const cfg = LIMITS[bucket];
  const r = redis();
  if (r) {
    const cache = (g.__zcRl ??= {});
    const rl = (cache[bucket] ??= new Ratelimit({ redis: r, limiter: Ratelimit.slidingWindow(cfg.tokens, cfg.window), prefix: `zc:rl:${bucket}` }));
    const res = await rl.limit(id);
    return { ok: res.success, retryAfterSec: Math.max(0, Math.ceil((res.reset - Date.now()) / 1000)) };
  }
  const mem = (g.__zcMemRl ??= new Map());
  const key = `${bucket}:${id}`;
  const now = Date.now();
  const span = windowMs(cfg.window);
  const hits = (mem.get(key) ?? []).filter((t: number) => now - t < span);
  if (hits.length >= cfg.tokens) return { ok: false, retryAfterSec: Math.ceil((span - (now - hits[0])) / 1000) };
  hits.push(now);
  mem.set(key, hits);
  return { ok: true, retryAfterSec: 0 };
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
