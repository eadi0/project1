/** Tiny typed fetch helper for client components. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public issues?: { path: string; message: string }[]) {
    super(message);
  }
}

export async function api<T>(url: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: { path: string; message: string }[] };
  if (!res.ok) {
    const detail = data.issues?.length ? `: ${data.issues.map((i) => `${i.path} ${i.message}`).join("; ")}` : "";
    throw new ApiError((data.error ?? `Request failed (${res.status})`) + detail, res.status, data.issues);
  }
  return data as T;
}
