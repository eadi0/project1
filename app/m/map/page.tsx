import type { Metadata } from "next";
import { MobileMap } from "@/components/mobile/mobile-map";
import { getLandMapData } from "@/lib/geo/datasets";

export const metadata: Metadata = { title: "Mobile — Land Map" };

export default async function MobileMapPage({ searchParams }: { searchParams: Promise<{ layer?: string }> }) {
  const { layer } = await searchParams;
  return <MobileMap data={getLandMapData()} initialLayer={layer === "flood" || layer === "rera" || layer === "grid" ? layer : undefined} />;
}
