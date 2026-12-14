import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { OrderError } from "@/lib/store/orders";
import { CostEngineError } from "@/lib/rule-engine/cost";

export function json<T>(data: T, init?: number | ResponseInit) {
  const base: ResponseInit = typeof init === "number" ? { status: init } : init ?? {};
  return NextResponse.json(data, { ...base, headers: { "Cache-Control": "no-store", ...(base.headers ?? {}) } });
}

export function errorResponse(err: unknown) {
  if (err instanceof ZodError) {
    return json({ error: "Invalid request", issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
  }
  if (err instanceof OrderError) return json({ error: err.message }, err.status);
  if (err instanceof CostEngineError) return json({ error: err.message }, 400);
  if (err instanceof SyntaxError) return json({ error: "Malformed JSON body" }, 400);
  console.error("[api] unexpected error", err);
  return json({ error: "Internal server error" }, 500);
}

export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new SyntaxError("Body too large");
  return JSON.parse(text || "{}");
}
