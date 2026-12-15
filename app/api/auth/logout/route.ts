import { json } from "@/lib/api/http";
import { clearSessionCookie } from "@/lib/server/auth/session";

export async function POST() {
  await clearSessionCookie();
  return json({ ok: true });
}
