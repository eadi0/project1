import "server-only";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/server/env";

const g = globalThis as unknown as { __zcRedis?: Redis; __zcMemKv?: Map<string, { v: unknown; exp: number }> };

/** Upstash Redis (HTTP, works on Vercel). Null when not configured. */
export function redis(): Redis | null {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;
  return (g.__zcRedis ??= new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }));
}

/**
 * Tiny key/value helper used for OTPs and caching. Falls back to process memory
 * in demo mode (fine for one dev server; NOT for production on Vercel).
 */
export const kv = {
  async get<T>(key: string): Promise<T | null> {
    const r = redis();
    if (r) return (await r.get<T>(key)) ?? null;
    const mem = (g.__zcMemKv ??= new Map());
    const hit = mem.get(key);
    if (!hit || hit.exp < Date.now()) return null;
    return hit.v as T;
  },
  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const r = redis();
    if (r) {
      await r.set(key, value, { ex: ttlSeconds });
      return;
    }
    (g.__zcMemKv ??= new Map()).set(key, { v: value, exp: Date.now() + ttlSeconds * 1000 });
  },
  async del(key: string): Promise<void> {
    const r = redis();
    if (r) {
      await r.del(key);
      return;
    }
    g.__zcMemKv?.delete(key);
  },
};

/** Cache-aside helper: returns the cached value or computes and stores it. */
export async function cached<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const hit = await kv.get<T>(key);
  if (hit !== null) return hit;
  const value = await compute();
  await kv.set(key, value, ttlSeconds);
  return value;
}
