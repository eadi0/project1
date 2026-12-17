import type { Metadata } from "next";
import { MobileTracker } from "@/components/mobile/mobile-tracker";

export const metadata: Metadata = { title: "Mobile — Deal Tracker & Escrow" };

export default function MobileTrackerPage() {
  return <MobileTracker />;
}
