import "server-only";
import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { env } from "@/lib/server/env";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __zcDb?: DB };

/**
 * Returns the Drizzle client, or null when DATABASE_URL is not set (demo mode:
 * the app keeps using the in-memory store in lib/store/orders.ts).
 */
export function db(): DB | null {
  if (!env.DATABASE_URL) return null;
  if (!g.__zcDb) {
    // Small pool: Vercel functions are short-lived. Use RDS Proxy or PgBouncer in front of RDS.
    const client = postgres(env.DATABASE_URL, { max: 5, prepare: false, ssl: env.NODE_ENV === "production" ? "require" : undefined });
    g.__zcDb = drizzle(client, { schema });
  }
  return g.__zcDb;
}

export { schema };
