import * as React from "react";

/**
 * Hash router for the static build. Only plain "#name" hashes are used
 * (letters, digits, hyphens), e.g. #quick-MH-PUN-MUL-HINJEWADI-245.
 */
const ROUTES: { name: string; path: string; param?: string }[] = [
  { name: "deal-tracker", path: "/deal-tracker", param: "record" },
  { name: "partner-portal", path: "/partner-portal", param: "order" },
  { name: "calculator", path: "/calculator", param: "record" },
  { name: "quick", path: "/report/quick", param: "id" },
  { name: "map", path: "/map", param: "focus" },
  { name: "state-rules", path: "/state-rules", param: "state" },
  { name: "mobile-map", path: "/m/map", param: "layer" },
  { name: "mobile-rules", path: "/m/rules", param: "state" },
  { name: "mobile-tracker", path: "/m/tracker" },
  { name: "mobile", path: "/m" },
  { name: "home", path: "/" },
];

export interface Route {
  path: string;
  param?: string;
}

/** Friendly aliases, mirroring the redirects in next.config.ts. */
const ALIASES: Record<string, string> = { lookup: "home", "quick-check": "quick", "landed-cost": "calculator" };

export function parseHash(hash: string): Route {
  let h = hash.replace(/^#/, "");
  for (const [a, to] of Object.entries(ALIASES)) if (h === a || h.startsWith(`${a}-`)) h = to + h.slice(a.length);
  for (const r of ROUTES) {
    if (h === r.name) return { path: r.path };
    if (r.param && h.startsWith(`${r.name}-`)) return { path: r.path, param: h.slice(r.name.length + 1) };
  }
  return { path: "/" };
}

/** "/report/quick?id=X" → "#quick-X" */
export function hrefToHash(href: string): string {
  if (href.startsWith("#")) return href;
  const url = new URL(href, "http://x");
  const r = ROUTES.find((x) => x.path === url.pathname);
  if (!r) return "#home";
  const v = r.param ? url.searchParams.get(r.param) : null;
  return v ? `#${r.name}-${v.replace(/[^A-Za-z0-9-]/g, "-")}` : `#${r.name}`;
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useRoute(): Route {
  const hash = React.useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return React.useMemo(() => parseHash(hash), [hash]);
}

export function navigate(href: string) {
  const h = hrefToHash(href);
  if (window.location.hash === h) return;
  window.location.hash = h;
}
