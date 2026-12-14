/**
 * Serves /api/* in the browser by calling the real Next.js route handlers.
 * Orders persist in this viewer's localStorage between visits (demo only).
 */
import * as lookup from "@/app/api/lookup/route";
import * as eligibility from "@/app/api/eligibility/route";
import * as cost from "@/app/api/calculate-cost/route";
import * as rulePacks from "@/app/api/rule-packs/route";
import * as orders from "@/app/api/orders/route";
import * as orderById from "@/app/api/orders/[id]/route";
import type { Order } from "@/lib/types/domain";

const KEY = "zc.static.orders.v1";
type Store = { orders: Map<string, Order>; seeded: boolean };

function restore() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as Order[];
    (globalThis as unknown as { __zcStore?: Store }).__zcStore = { orders: new Map(list.map((o) => [o.id, o])), seeded: true };
  } catch {
    /* storage unavailable — start fresh */
  }
}

function persist() {
  try {
    const s = (globalThis as unknown as { __zcStore?: Store }).__zcStore;
    if (s) window.localStorage.setItem(KEY, JSON.stringify(Array.from(s.orders.values())));
  } catch {
    /* ignore */
  }
}

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response> | Response;

function route(pathname: string, method: string): { h: Handler; id?: string } | null {
  const m = (mod: Record<string, unknown>) => (mod[method] as Handler | undefined) ?? null;
  const pick = (mod: Record<string, unknown>, id?: string) => {
    const h = m(mod);
    return h ? { h, id } : null;
  };
  if (pathname === "/api/lookup") return pick(lookup);
  if (pathname === "/api/eligibility") return pick(eligibility);
  if (pathname === "/api/calculate-cost") return pick(cost);
  if (pathname === "/api/rule-packs") return pick(rulePacks);
  if (pathname === "/api/orders") return pick(orders);
  const om = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (om) return pick(orderById, decodeURIComponent(om[1]));
  return null;
}

export function installApiShim() {
  restore();
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.href);
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);
    const method = (init?.method ?? "GET").toUpperCase();
    const r = route(url.pathname, method);
    if (!r) return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    const req = new Request(`https://zameencheck.local${url.pathname}${url.search}`, { method, headers: init?.headers, body: init?.body });
    const res = await r.h(req, { params: Promise.resolve({ id: r.id ?? "" }) });
    if (url.pathname.startsWith("/api/orders")) persist();
    return res;
  };
}
