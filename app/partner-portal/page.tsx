import type { Metadata } from "next";
import { PartnerPortal } from "@/components/partner/partner-portal";

export const metadata: Metadata = { title: "Empanelled Lawyer & Surveyor Workbench" };

export default async function PartnerPortalPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return <PartnerPortal initialOrderId={order} />;
}
