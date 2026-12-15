import { json } from "@/lib/api/http";
import { getSession } from "@/lib/server/auth/session";

/** GET /api/auth/me — who is logged in (null when logged out). */
export async function GET() {
  const s = await getSession();
  return json({ user: s ? { phone: s.phone, role: s.role } : null });
}
