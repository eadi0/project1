"use client";

import * as React from "react";
import { project, TILE_SIZE } from "@/lib/geo/projection";
import type { MapView } from "./use-map-view";

export type BaseMap = "satellite" | "terrain" | "street";

/** Set NEXT_PUBLIC_MAPBOX_TOKEN to use Mapbox satellite + street tiles (licensed for commercial use). */
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const mapbox = (style: string) => `https://api.mapbox.com/styles/v1/mapbox/${style}/tiles/256/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`;

/** Key-free public raster sources by default. Each falls back to the built-in vector base if it cannot load. */
export const BASEMAPS: Record<BaseMap, { url: string; subdomains?: string[]; maxNative: number; attribution: string }> = {
  satellite: MAPBOX_TOKEN
    ? { url: mapbox("satellite-streets-v12"), maxNative: 20, attribution: "© Mapbox © OpenStreetMap contributors © Maxar" }
    : {
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maxNative: 18,
        attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
      },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    subdomains: ["a", "b", "c"],
    maxNative: 17,
    attribution: "© OpenStreetMap contributors, SRTM · © OpenTopoMap (CC-BY-SA)",
  },
  street: MAPBOX_TOKEN
    ? { url: mapbox("streets-v12"), maxNative: 20, attribution: "© Mapbox © OpenStreetMap contributors" }
    : {
        url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        subdomains: ["a", "b", "c", "d"],
        maxNative: 19,
        attribution: "© OpenStreetMap contributors · © CARTO",
      },
};

function tileUrl(base: BaseMap, z: number, x: number, y: number) {
  const b = BASEMAPS[base];
  const s = b.subdomains ? b.subdomains[(x + y) % b.subdomains.length] : "";
  return b.url.replace("{s}", s).replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
}

export type TileHealth = "loading" | "ok" | "failed";

/**
 * Raster tiles positioned under the vector layers. Reports health so the
 * viewer can switch to the vector base when the network or a CSP blocks tiles.
 */
export function TileLayer({
  base,
  view,
  width,
  height,
  onHealth,
}: {
  base: BaseMap;
  view: MapView;
  width: number;
  height: number;
  onHealth: (h: TileHealth) => void;
}) {
  const stats = React.useRef({ ok: 0, err: 0 });
  const healthRef = React.useRef<TileHealth>("loading");
  const report = React.useCallback(
    (h: TileHealth) => {
      if (healthRef.current === h) return;
      healthRef.current = h;
      onHealth(h);
    },
    [onHealth],
  );

  React.useEffect(() => {
    stats.current = { ok: 0, err: 0 };
    healthRef.current = "loading";
    onHealth("loading");
    // No tile at all within 9 s → treat the source as unreachable.
    const t = setTimeout(() => stats.current.ok === 0 && report("failed"), 9000);
    return () => clearTimeout(t);
  }, [base, onHealth, report]);

  if (!width || !height) return null;
  const b = BASEMAPS[base];
  const tz = Math.max(0, Math.min(b.maxNative, Math.round(view.zoom)));
  const scale = 2 ** (view.zoom - tz);
  const ts = TILE_SIZE * scale;
  const c = project(view.center, tz);
  const ox = width / 2 - c.x * scale, oy = height / 2 - c.y * scale;
  const x0 = Math.floor(-ox / ts), x1 = Math.floor((width - ox) / ts);
  const y0 = Math.max(0, Math.floor(-oy / ts)), y1 = Math.min(2 ** tz - 1, Math.floor((height - oy) / ts));
  const tiles: React.ReactNode[] = [];
  const n = 2 ** tz;
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const wx = ((x % n) + n) % n;
      tiles.push(
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${base}/${tz}/${x}/${y}`}
          src={tileUrl(base, tz, wx, y)}
          alt=""
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            e.currentTarget.style.opacity = "1";
            stats.current.ok++;
            report("ok");
          }}
          onError={(e) => {
            e.currentTarget.style.visibility = "hidden";
            stats.current.err++;
            if (stats.current.ok === 0 && stats.current.err >= 3) report("failed");
          }}
          className="absolute max-w-none select-none opacity-0 transition-opacity duration-300"
          style={{ left: Math.round(ox + x * ts), top: Math.round(oy + y * ts), width: Math.ceil(ts) + 1, height: Math.ceil(ts) + 1 }}
        />,
      );
    }
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {tiles}
    </div>
  );
}
