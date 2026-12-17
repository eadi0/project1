import type { Metadata } from "next";
import { MobileHome } from "@/components/mobile/mobile-home";

export const metadata: Metadata = { title: "Mobile — Plot Lookup & Quick Shield" };

export default function MobileHomePage() {
  return <MobileHome />;
}
