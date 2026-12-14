/**
 * Planar parcel geometry in a local metric frame (x = east, y = north, metres).
 * Mirrors the PostGIS operations the production boundary service runs
 * (ST_Transform → ST_Area / ST_Intersection / ST_Union) so results match.
 */

export type Pt = { x: number; y: number };

/** Equirectangular projection around the polygon's own centroid — accurate to cm for parcels < 1 km. */
export function toLocalMetres(polygon: Array<[number, number]>): Pt[] {
  const lat0 = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const lng0 = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  return polygon.map(([lat, lng]) => ({ x: (lng - lng0) * kx, y: (lat - lat0) * 111_320 }));
}

/** Signed shoelace area (positive when counter-clockwise). */
function signedArea(poly: Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export const area = (poly: Pt[]) => Math.abs(signedArea(poly));

export function centroid(poly: Pt[]): Pt {
  return { x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length };
}

export function ccw(poly: Pt[]): Pt[] {
  return signedArea(poly) < 0 ? [...poly].reverse() : poly;
}

export function scaleAbout(poly: Pt[], k: number, c = centroid(poly)): Pt[] {
  return poly.map((p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }));
}

function lineIntersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt {
  const a1 = b.y - a.y, b1 = a.x - b.x, c1 = a1 * a.x + b1 * a.y;
  const a2 = d.y - c.y, b2 = c.x - d.x, c2 = a2 * c.x + b2 * c.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return b;
  return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
}

/** Sutherland–Hodgman: subject ∩ convex clip polygon. */
export function intersectConvex(subject: Pt[], clip: Pt[]): Pt[] {
  const C = ccw(clip);
  let out = subject;
  for (let i = 0; i < C.length && out.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length];
    const inside = (p: Pt) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-9;
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length];
      if (inside(q)) {
        if (!inside(p)) out.push(lineIntersect(p, q, a, b));
        out.push(q);
      } else if (inside(p)) out.push(lineIntersect(p, q, a, b));
    }
  }
  return out;
}

/** Move edge i (vertex i → i+1) inward by `depth` metres, keeping adjacent edges' directions. */
export function insetEdge(poly: Pt[], edge: number, depth: number): Pt[] {
  const P = ccw(poly);
  const n = P.length;
  const i = ((edge % n) + n) % n;
  const a = P[i], b = P[(i + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // inward normal of a CCW polygon is the left normal
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  const a2 = { x: a.x + nx * depth, y: a.y + ny * depth };
  const b2 = { x: b.x + nx * depth, y: b.y + ny * depth };
  const prev = P[(i - 1 + n) % n], next = P[(i + 2) % n];
  const out = [...P];
  out[i] = lineIntersect(prev, a, a2, b2);
  out[(i + 1) % n] = lineIntersect(b, next, a2, b2);
  return out;
}

/** Edge lengths in metres. */
export function edgeLengths(poly: Pt[]): number[] {
  return poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
}

export const M_TO_FT = 3.28084;

/** Compass side ("north", "east", …) an edge of a CCW polygon faces, from its outward normal. */
export function edgeFacing(poly: Pt[], edge: number): "north" | "east" | "south" | "west" {
  const P = ccw(poly);
  const a = P[edge % P.length], b = P[(edge + 1) % P.length];
  const nx = b.y - a.y, ny = -(b.x - a.x); // outward (right) normal of a CCW ring
  const deg = ((Math.atan2(nx, ny) * 180) / Math.PI + 360) % 360;
  return (["north", "east", "south", "west"] as const)[Math.round(deg / 90) % 4];
}
