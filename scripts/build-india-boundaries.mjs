#!/usr/bin/env node
/**
 * Builds the State and District boundary layers used by the Land Map (/map).
 *
 * Source: DataMeet-derived district polygons (Census 2011 base, updated) as
 * redistributed by github.com/udit-001/india-maps-data, pinned to one commit.
 * The national outline follows the Survey of India depiction of the border.
 *
 *   node scripts/build-india-boundaries.mjs          download (cached) + build
 *   node scripts/build-india-boundaries.mjs --check  build, print match stats only
 *
 * Output (public/data/boundaries):
 *   states.json              all 36 States/UTs, dissolved from districts
 *   districts/{lgdState}.json  one file per State/UT, loaded lazily by the map
 *   meta.json                attribution, counts and LGD match report
 *
 * Feature format (compact, not GeoJSON, to keep the payload small):
 *   { c: lgdCode|null, n: name, s: lgdStateCode, b: [w,s,e,n], l: [lng,lat], p: Polygon[] }
 *   Polygon = Ring[]; Ring = flat [lng,lat,lng,lat,...] (first ring outer).
 */
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const mapshaper = require("mapshaper");

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SOURCE_COMMIT = "2884453";
const SOURCE_URL = `https://raw.githubusercontent.com/udit-001/india-maps-data/${SOURCE_COMMIT}/geojson/india.geojson`;
const CACHE = path.join(ROOT, ".cache/boundaries/india.geojson");
const OUT = path.join(ROOT, "public/data/boundaries");
const LOC = path.join(ROOT, "public/data/locations");
const CHECK = process.argv.includes("--check");

const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\(.*?\)/g, "")
    .replace(/\bdistrict\b/g, "")
    .replace(/[^a-z]/g, "");

/** Renamed / re-spelt districts: census-era name → current LGD name. */
const ALIASES = {
  27: { ahmednagar: "Ahilyanagar", osmanabad: "Dharashiv", aurangabad: "Chhatrapati Sambhajinagar" },
  23: { hoshangabad: "Narmadapuram", narsinghpur: "Narsimhapur", khargone: "Khargone (West Nimar)", khandwa: "Khandwa (East Nimar)" },
  24: { kutch: "Kachchh", mehsana: "Mahesana", dang: "Dangs", chhotaudaipur: "Chhotaudepur", panchmahal: "Panch Mahals", aravalli: "Arvalli" },
  21: {
    cuttack: "Kataka", angul: "Anugola", balasore: "Baleshwar", bargarh: "Baragada", deogarh: "Debagada",
    sundargarh: "Sundaragada", nayagarh: "Nayagada", kandhamal: "Kandhamala", kendrapara: "Kendrapada",
    jagatsinghpur: "Jagatsinghapur", nabarangapur: "Nabarangpur",
  },
  36: { warangalurban: "Hanumakonda", warangalrural: "Warangal", komarambheem: "Kumuram Bheem Asifabad", jagtial: "Jagitial", jangaon: "Jangoan" },
  22: { gariaband: "Gariyaband", bametara: "Bemetara", balodabazar: "Balodabazar-Bhatapara", koriya: "Korea", balrampur: "Balrampur-Ramanujganj" },
  28: { anantapur: "Ananthapuramu", spsnellore: "Sri Potti Sriramulu Nellore" },
  29: { chamarajanagara: "Chamarajanagar", ramanagara: "Bengaluru South" },
  33: { nilgiris: "The Nilgiris", kanyakumari: "Kanniyakumari" },
  18: { morigaon: "Marigaon", kamrupmetropolitan: "Kamrup Metro", karimganj: "Sribhumi", southsalmaramankachar: "South Salmara Mancachar" },
  16: { sipahijala: "Sepahijala", unokoti: "Unakoti" },
  15: { saiha: "Siaha" },
  12: { upperdibangvalley: "Dibang Valley" },
  35: { southandaman: "South Andamans" },
  9: { lakhimpurkheri: "Kheri", maharajganj: "Mahrajganj" },
  11: { northsikkim: "Mangan", westsikkim: "Gyalshing", southsikkim: "Namchi", eastsikkim: "Gangtok" },
  10: { westchamparan: "Pashchim Champaran", eastchamparan: "Purbi Champaran", kaimur: "Kaimur (Bhabua)" },
  20: { sahibganj: "Sahebganj", eastsinghbhum: "East Singhbum" },
  37: { leh: "Leh Ladakh" },
  1: { punch: "Poonch", shopiyan: "Shopian" },
  34: { mahe: "Puducherry", yanam: "Puducherry" },
  31: { lakshadweep: "Lakshadweep District" },
};

/** Sørensen–Dice on bigrams, used only as a last resort with a high bar. */
function dice(a, b) {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const grams = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const g = a.slice(i, i + 2);
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  let hit = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const g = b.slice(i, i + 2);
    const n = grams.get(g) ?? 0;
    if (n > 0) {
      grams.set(g, n - 1);
      hit++;
    }
  }
  return (2 * hit) / (a.length + b.length - 2);
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function source() {
  if (!(await exists(CACHE))) {
    console.log(`↓ ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error(`download failed: ${res.status}`);
    await mkdir(path.dirname(CACHE), { recursive: true });
    await writeFile(CACHE, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(await readFile(CACHE, "utf8"));
}

const r = (v, d) => Math.round(v * d) / d;

/** GeoJSON geometry → compact polygons + bbox + label point. */
function compact(geom, dp) {
  const k = 10 ** dp;
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
  let w = 180, s = 90, e = -180, n = -90;
  let best = null, bestArea = -1;
  const out = [];
  for (const poly of polys) {
    const rings = [];
    for (const ring of poly) {
      const flat = [];
      let px = NaN, py = NaN;
      for (const [x, y] of ring) {
        const rx = r(x, k), ry = r(y, k);
        if (rx === px && ry === py) continue;
        flat.push(rx, ry);
        px = rx;
        py = ry;
        if (rx < w) w = rx;
        if (rx > e) e = rx;
        if (ry < s) s = ry;
        if (ry > n) n = ry;
      }
      if (flat.length >= 8) rings.push(flat);
    }
    if (!rings.length) continue;
    out.push(rings);
    const a = Math.abs(ringArea(rings[0]));
    if (a > bestArea) {
      bestArea = a;
      best = rings;
    }
  }
  return { p: out, b: [w, s, e, n], l: best ? labelPoint(best) : [r((w + e) / 2, k), r((s + n) / 2, k)] };
}

function ringArea(f) {
  let a = 0;
  for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) a += (f[j] + f[i]) * (f[j + 1] - f[i + 1]);
  return a / 2;
}

function inRing(x, y, f) {
  let inside = false;
  for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
    const xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Pole-of-inaccessibility-lite: best interior grid point farthest from edges. */
function labelPoint(rings) {
  const outer = rings[0];
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (let i = 0; i < outer.length; i += 2) {
    w = Math.min(w, outer[i]);
    e = Math.max(e, outer[i]);
    s = Math.min(s, outer[i + 1]);
    n = Math.max(n, outer[i + 1]);
  }
  const N = 24;
  let best = [(w + e) / 2, (s + n) / 2], bestD = -1;
  for (let i = 1; i < N; i++) {
    for (let j = 1; j < N; j++) {
      const x = w + ((e - w) * i) / N, y = s + ((n - s) * j) / N;
      if (!inRing(x, y, outer) || rings.slice(1).some((h) => inRing(x, y, h))) continue;
      let d = Infinity;
      for (const ring of rings) {
        for (let k = 0, m = ring.length - 2; k < ring.length; m = k, k += 2) d = Math.min(d, segDist(x, y, ring[m], ring[m + 1], ring[k], ring[k + 1]));
      }
      if (d > bestD) {
        bestD = d;
        best = [x, y];
      }
    }
  }
  return [r(best[0], 1000), r(best[1], 1000)];
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  const cx = ax + t * dx - px, cy = ay + t * dy - py;
  return Math.sqrt(cx * cx + cy * cy);
}

async function run(geojson, commands) {
  const out = await mapshaper.applyCommands(`-i in.json ${commands} -o out.json format=geojson`, { "in.json": geojson });
  return JSON.parse(out["out.json"]);
}

async function main() {
  const src = await source();
  const lgdStates = JSON.parse(await readFile(path.join(LOC, "states.json"), "utf8"));
  const stateByNorm = new Map(lgdStates.map((s) => [norm(s.n), s]));
  const stateFor = (name) => stateByNorm.get(norm(name)) ?? stateByNorm.get("the" + norm(name));

  const lgdDistricts = new Map();
  for (const st of lgdStates) {
    const rows = JSON.parse(await readFile(path.join(LOC, "districts", `${st.c}.json`), "utf8"));
    lgdDistricts.set(st.c, rows.map(([c, n]) => ({ c, n, k: norm(n) })));
  }

  const report = { matched: 0, aliased: 0, fuzzy: 0, unmatched: [], features: 0 };
  const features = [];
  for (const f of src.features) {
    const p = f.properties ?? {};
    if (!p.district) continue; // per-state outline duplicates: we dissolve our own
    const st = stateFor(p.st_nm);
    if (!st) throw new Error(`unknown state ${p.st_nm}`);
    const rows = lgdDistricts.get(st.c);
    const key = norm(p.district);
    let hit = rows.find((d) => d.k === key);
    if (hit) report.matched++;
    else {
      const alias = ALIASES[st.c]?.[key];
      if (alias) hit = rows.find((d) => d.k === norm(alias));
      if (hit) report.aliased++;
      else {
        let best = null, score = 0;
        for (const d of rows) {
          const sc = dice(key, d.k);
          if (sc > score) {
            score = sc;
            best = d;
          }
        }
        if (best && score >= 0.82) {
          hit = best;
          report.fuzzy++;
        } else report.unmatched.push(`${p.district} (${st.n})`);
      }
    }
    report.features++;
    features.push({
      type: "Feature",
      properties: { c: hit?.c ?? null, n: hit?.n ?? p.district, s: st.c, sn: st.n, src: p.district },
      geometry: f.geometry,
    });
  }

  const fc = { type: "FeatureCollection", features };
  console.log(
    `districts: ${report.features} · exact ${report.matched} · alias ${report.aliased} · fuzzy ${report.fuzzy} · unmatched ${report.unmatched.length}`,
  );
  if (report.unmatched.length) console.log("  unmatched:", report.unmatched.join(", "));
  if (CHECK) return;

  // Districts: topology-aware simplification so shared edges stay shared.
  const districts = await run(fc, "-simplify interval=150 keep-shapes");
  // States: dissolve districts, then simplify harder for the national view.
  const states = await run(fc, "-dissolve s copy-fields=sn -simplify interval=400 keep-shapes");

  await mkdir(path.join(OUT, "districts"), { recursive: true });
  const stateOut = [];
  for (const f of states.features) {
    const st = lgdStates.find((x) => x.c === f.properties.s);
    stateOut.push({ c: st.c, n: st.n, s: st.c, ut: st.ut, ...compact(f.geometry, 3) });
  }
  stateOut.sort((a, b) => a.n.localeCompare(b.n));
  await writeFile(path.join(OUT, "states.json"), JSON.stringify({ v: 1, f: stateOut }));

  const byState = new Map();
  for (const f of districts.features) {
    const list = byState.get(f.properties.s) ?? [];
    const c = compact(f.geometry, 3);
    if (!c.p.length) continue;
    list.push({ c: f.properties.c, n: f.properties.n, s: f.properties.s, ...c });
    byState.set(f.properties.s, list);
  }
  const sizes = {};
  for (const [s, list] of byState) {
    // Merge split features that resolved to the same LGD district (e.g. Mahe+Yanam → Puducherry).
    const merged = [];
    for (const d of list.sort((a, b) => a.n.localeCompare(b.n))) {
      const prev = d.c != null && merged.find((m) => m.c === d.c);
      if (prev) {
        prev.p.push(...d.p);
        prev.b = [Math.min(prev.b[0], d.b[0]), Math.min(prev.b[1], d.b[1]), Math.max(prev.b[2], d.b[2]), Math.max(prev.b[3], d.b[3])];
      } else merged.push(d);
    }
    const body = JSON.stringify({ v: 1, f: merged });
    sizes[s] = body.length;
    await writeFile(path.join(OUT, "districts", `${s}.json`), body);
  }

  const statesSize = JSON.stringify({ v: 1, f: stateOut }).length;
  const meta = {
    version: 1,
    source: "DataMeet community district boundaries, via github.com/udit-001/india-maps-data",
    sourceUrl: SOURCE_URL,
    commit: SOURCE_COMMIT,
    note: "Indicative administrative boundaries for orientation only — not survey-grade and not a legal record. External boundary per Survey of India depiction.",
    built: new Date().toISOString().slice(0, 10),
    states: stateOut.length,
    districts: report.features,
    lgdMatch: { exact: report.matched, alias: report.aliased, fuzzy: report.fuzzy, unmatched: report.unmatched },
    bytes: { states: statesSize, districts: Object.values(sizes).reduce((a, b) => a + b, 0) },
  };
  await writeFile(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 2) + "\n");
  console.log(
    `states.json ${(statesSize / 1024).toFixed(0)} KB · districts ${(meta.bytes.districts / 1024).toFixed(0)} KB across ${byState.size} files (max ${(Math.max(...Object.values(sizes)) / 1024).toFixed(0)} KB)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
