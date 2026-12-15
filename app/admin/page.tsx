import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, CircleDashed, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/server/auth/session";
import { integrations, type IntegrationKey } from "@/lib/server/env";
import { BACK_OFFICE_ROLES } from "@/lib/auth/shared";
import { listOrders } from "@/lib/store/orders";
import { escrowStatus } from "@/lib/deal/escrow";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LABELS: Record<IntegrationKey, { name: string; vendor: string }> = {
  database: { name: "Database (PostGIS)", vendor: "AWS RDS Mumbai" },
  redis: { name: "Cache & rate limits", vendor: "Upstash Redis" },
  smsOtp: { name: "SMS OTP login", vendor: "MSG91" },
  whatsapp: { name: "WhatsApp alerts", vendor: "MSG91" },
  email: { name: "Email", vendor: "Amazon SES" },
  storage: { name: "Deed storage", vendor: "Amazon S3" },
  payments: { name: "Payments", vendor: "Razorpay" },
  escrow: { name: "Escrow", vendor: "Razorpay Route" },
  kyc: { name: "KYC & eSign", vendor: "Digio" },
  search: { name: "Search", vendor: "Algolia" },
  maps: { name: "Maps", vendor: "Mapbox" },
  analytics: { name: "Analytics", vendor: "PostHog" },
  errorTracking: { name: "Error tracking", vendor: "Sentry" },
};

/** Back office for staff, empanelled advocates and admins. */
export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin");
  if (!BACK_OFFICE_ROLES.includes(session.role)) redirect("/");

  const orders = listOrders();
  return (
    <div className="container space-y-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-800">Back office</h1>
        <p className="text-sm text-muted-foreground">
          Logged in as {session.phone} · <Badge variant="outline">{session.role}</Badge>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" /> Orders ({orders.length})
          </CardTitle>
          <CardDescription>Advocates review titles in the partner workbench. Escrow is released only when every gate is met.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Plot</th>
                <th className="py-2 pr-4">Placed</th>
                <th className="py-2 pr-4">Paid</th>
                <th className="py-2 pr-4">Advocate verdict</th>
                <th className="py-2 pr-4">Escrow</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t">
                  <td className="py-2 pr-4 font-mono text-xs">
                    <Link className="text-brand-700 underline-offset-2 hover:underline" href={`/partner-portal?order=${encodeURIComponent(o.id)}`}>
                      {o.id}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">{o.plotLabel}</td>
                  <td className="py-2 pr-4">{formatDate(o.createdAt)}</td>
                  <td className="py-2 pr-4">{formatINR(o.amountPaid)}</td>
                  <td className="py-2 pr-4">{o.certificate?.verdict ?? "Pending"}</td>
                  <td className="py-2 pr-4">{escrowStatus(o).state}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {session.role === "ADMIN" && (
        <Card>
          <CardHeader>
            <CardTitle>Service connections</CardTitle>
            <CardDescription>Grey items run in demo mode until their keys are added in Vercel → Settings → Environment Variables.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(LABELS) as IntegrationKey[]).map((k) => (
                <li key={k} className="flex items-center gap-2 rounded-md border p-2.5 text-sm">
                  {integrations[k] ? <CheckCircle2 className="size-4 text-clear" /> : <CircleDashed className="size-4 text-muted-foreground" />}
                  <span className="font-medium">{LABELS[k].name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{LABELS[k].vendor}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
