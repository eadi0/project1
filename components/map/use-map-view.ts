"use client";

import * as React from "react";
import { fitZoom, project, unproject, type LngLat } from "@/lib/geo/projection";

export const MIN_ZOOM = 4;
export const MAX_ZOOM = 21;

export interface MapView {
  center: LngLat;
  zoom: number;
}

const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Slippy-map camera: a centre + fractional zoom in Web Mercator, with
 * pan, zoom-around-point, animated fly-to (zooms out for long hops) and fit.
 */
export function useMapView(initial: MapView) {
  const [view, setView] = React.useState<MapView>(initial);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const viewRef = React.useRef(view);
  viewRef.current = view;
  const sizeRef = React.useRef(size);
  sizeRef.current = size;
  const anim = React.useRef<number | null>(null);

  const stop = React.useCallback(() => {
    if (anim.current != null) cancelAnimationFrame(anim.current);
    anim.current = null;
  }, []);

  React.useEffect(() => stop, [stop]);

  /** Screen pixel (relative to the container) of a position. */
  const toScreen = React.useCallback(
    (ll: LngLat, v: MapView = view) => {
      const c = project(v.center, v.zoom);
      const p = project(ll, v.zoom);
      return { x: p.x - c.x + size.width / 2, y: p.y - c.y + size.height / 2 };
    },
    [view, size],
  );

  const toLngLat = React.useCallback(
    (x: number, y: number, v: MapView = viewRef.current): LngLat => {
      const c = project(v.center, v.zoom);
      return unproject(c.x + x - sizeRef.current.width / 2, c.y + y - sizeRef.current.height / 2, v.zoom);
    },
    [],
  );

  const panBy = React.useCallback(
    (dx: number, dy: number) => {
      stop();
      setView((v) => {
        const c = project(v.center, v.zoom);
        return { ...v, center: unproject(c.x - dx, c.y - dy, v.zoom) };
      });
    },
    [stop],
  );

  /** Zoom by `delta` keeping the position under screen point (x, y) fixed. */
  const zoomAround = React.useCallback(
    (delta: number, x?: number, y?: number) => {
      stop();
      setView((v) => {
        const z = clampZoom(v.zoom + delta);
        if (z === v.zoom) return v;
        const w = sizeRef.current.width, h = sizeRef.current.height;
        const px = x ?? w / 2, py = y ?? h / 2;
        const c = project(v.center, v.zoom);
        const anchor = unproject(c.x + px - w / 2, c.y + py - h / 2, v.zoom);
        const a2 = project(anchor, z);
        return { zoom: z, center: unproject(a2.x - (px - w / 2), a2.y - (py - h / 2), z) };
      });
    },
    [stop],
  );

  const flyTo = React.useCallback(
    (target: MapView, opts: { duration?: number; offset?: { x: number; y: number } } = {}) => {
      stop();
      const from = viewRef.current;
      const to = { center: target.center, zoom: clampZoom(target.zoom) };
      // Shift so the target lands at screen offset (e.g. left of an open drawer).
      if (opts.offset) {
        const p = project(to.center, to.zoom);
        to.center = unproject(p.x - opts.offset.x, p.y - opts.offset.y, to.zoom);
      }
      const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const a = project(from.center, 0), b = project(to.center, 0);
      const minZ = Math.min(from.zoom, to.zoom);
      const distPx = Math.hypot(b.x - a.x, b.y - a.y) * 2 ** minZ;
      const w = Math.max(320, sizeRef.current.width);
      const bump = distPx > w ? Math.min(minZ - MIN_ZOOM, Math.log2(distPx / w) + 1) : 0;
      const duration = reduce ? 0 : opts.duration ?? Math.min(1800, 550 + bump * 160 + Math.abs(to.zoom - from.zoom) * 40);
      if (duration <= 0) {
        setView(to);
        return;
      }
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        const e = ease(t);
        const z = from.zoom + (to.zoom - from.zoom) * e - bump * 4 * e * (1 - e);
        const cx = a.x + (b.x - a.x) * e, cy = a.y + (b.y - a.y) * e;
        setView({ zoom: z, center: unproject(cx, cy, 0) });
        if (t < 1) anim.current = requestAnimationFrame(tick);
        else anim.current = null;
      };
      anim.current = requestAnimationFrame(tick);
    },
    [stop],
  );

  const fitBounds = React.useCallback(
    (bbox: [number, number, number, number], opts: { pad?: number; maxZoom?: number; offset?: { x: number; y: number }; animate?: boolean } = {}) => {
      const { width, height } = sizeRef.current;
      const z = fitZoom(bbox, width || 800, height || 600, opts.pad ?? 56, opts.maxZoom ?? 19.5);
      const center: LngLat = [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
      if (opts.animate === false) {
        stop();
        setView({ center, zoom: z });
      } else flyTo({ center, zoom: z }, { offset: opts.offset });
    },
    [flyTo, stop],
  );

  return { view, setView, size, setSize, toScreen, toLngLat, panBy, zoomAround, flyTo, fitBounds, stop };
}
