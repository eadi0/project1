import type { Metadata } from "next";
import { LandMapViewer } from "@/components/map/land-map-viewer";
import { getLandMapData } from "@/lib/geo/datasets";

export const metadata: Metadata = {
  title: "Land Map Explorer",
  description: "Pan-India land map: all 36 States & UTs with district boundaries, sample parcels in eight cities, with title status, boundary dimensions, master-plan and flood overlays.",
};

export default async function MapPage({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const { focus } = await searchParams;
  return (
    <div className="h-[calc(100dvh-4rem-1px-var(--plotbar,0px))] w-full">
      <h1 className="sr-only">Land Map Explorer</h1>
      <LandMapViewer data={getLandMapData()} focus={focus} />
    </div>
  );
}
