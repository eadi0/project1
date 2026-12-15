/**
 * Seed the pan-India LGD location hierarchy as static JSON shards.
 *
 *   State → District → Sub-District (Taluka / Tehsil / Mandal) → Village
 *
 * Output (public/data/locations/, served as static files):
 *   meta.json                       source, snapshot date, checksums, counts
 *   states.json                     [{ c, n, l, ut, d }]       36 states/UTs
 *   districts/{state}.json          [[code, name, subdistricts]]
 *   subdistricts/{district}.json    [[code, name, villages]]
 *   villages/{subdistrict}.json     [[code, name]]              ~5–40 KB each
 *
 * Codes are the official numeric LGD codes, kept exactly (no re-numbering), so
 * they map onto API Setu / Bhu-Naksha / Mahabhulekh / Bhoomi lookups.
 *
 * Sources, in order (override with --source=remote|csv):
 *   1. remote  ramSeraph/opendata LGD snapshot (Parquet + SHA-256 manifest)
 *              https://ramseraph.github.io/opendata/lgd/
 *   2. csv     data/lgd_villages.csv — an LGD "villages" report export
 *              (State/District/Sub-District/Village codes + names)
 *
 * Idempotent: downloads are cached in .cache/lgd keyed by checksum and
 * verified; output is deterministic (sorted, no timestamps) and written to a
 * temp dir that atomically replaces the previous output, so re-running with
 * an unchanged snapshot produces a byte-identical tree.
 *
 * Usage:
 *   npm run seed:lgd                    # fetch latest snapshot (cached) and write shards
 *   npm run seed:lgd -- --source=csv    # offline: build from data/lgd_villages.csv
 *   npm run seed:lgd -- --verify        # only re-read the output and print counts
 *   flags: --csv=path/to/file.csv  --out=path/to/output-dir
 *   (behind an HTTPS proxy on Node 22: NODE_USE_ENV_PROXY=1 npm run seed:lgd)
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";

const ROOT = process.cwd();
const argv = process.argv.slice(2);
const flag = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const OUT = path.resolve(ROOT, flag("out") ?? "public/data/locations");
const CACHE = path.join(ROOT, ".cache/lgd");
const CSV_FALLBACK = path.resolve(ROOT, flag("csv") ?? "data/lgd_villages.csv");
const METADATA_URL = "https://ramseraph.github.io/opendata/lgd/data/metadata.json";
const DATASETS = ["states", "districts", "subdistricts", "villages"] as const;
type Dataset = (typeof DATASETS)[number];

/** Union-territory LGD state codes (used when the source does not say). */
const UT_CODES = new Set([1, 4, 7, 31, 34, 35, 37, 38]);

/* ───────────────────────── logging ───────────────────────── */

const t0 = Date.now();
const log = (msg: string) => console.log(`[lgd ${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s] ${msg}`);
const fail = (msg: string): never => {
  console.error(`[lgd] ✖ ${msg}`);
  process.exit(1);
};
function progress(label: string, done: number, total: number) {
  if (!process.stdout.isTTY) {
    if (done === total || done % Math.ceil(total / 10) === 0) log(`${label} ${done.toLocaleString("en-IN")}/${total.toLocaleString("en-IN")}`);
    return;
  }
  const w = 28, f = Math.round((done / total) * w);
  process.stdout.write(`\r[lgd] ${label} [${"█".repeat(f)}${"░".repeat(w - f)}] ${done.toLocaleString("en-IN")}/${total.toLocaleString("en-IN")}`);
  if (done === total) process.stdout.write("\n");
}

/* ───────────────────────── normalisation ───────────────────────── */

const SMALL = new Set(["and", "of", "the", "alias", "urf", "at", "to"]);
const ROMAN = /^(i{1,3}|iv|v|vi{0,3}|ix|x{1,3})$/i;

/** Trim, collapse whitespace, tidy punctuation, and Title Case names that arrive ALL CAPS / lowercase. */
export function normaliseName(raw: string): string {
  let s = String(raw ?? "")
    .replace(/[ \s]+/g, " ")
    .replace(/\s+([,)])/g, "$1")
    .replace(/([(])\s+/g, "$1")
    .trim();
  if (!s) return s;
  const shouting = s === s.toUpperCase() && /[A-Z]{2}/.test(s);
  const whisper = s === s.toLowerCase();
  if (shouting || whisper) {
    s = s.toLowerCase().replace(/[a-z][a-z'’]*/g, (w) => w[0].toUpperCase() + w.slice(1));
  }
  // Consistent connectors and numerals everywhere ("Jammu And Kashmir" → "Jammu and Kashmir").
  return s
    .split(" ")
    .map((w, i) => {
      const bare = w.replace(/[^A-Za-z]/g, "");
      if (ROMAN.test(bare) && bare.length <= 4 && w === bare) return w.toUpperCase();
      if (i > 0 && SMALL.has(w.toLowerCase())) return w.toLowerCase();
      return w;
    })
    .join(" ");
}

function lgdCode(v: unknown, what: string): number {
  const s = String(v ?? "").trim();
  if (!/^\d+$/.test(s)) throw new Error(`non-numeric ${what} code "${s}"`);
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`invalid ${what} code "${s}"`);
  return n;
}

/* ───────────────────────── model ───────────────────────── */

interface State { code: number; name: string; local: string; ut: boolean }
interface District { code: number; name: string; state: number }
interface SubDistrict { code: number; name: string; district: number }
interface Village { code: number; name: string; sub: number }
interface Hierarchy {
  states: State[];
  districts: District[];
  subdistricts: SubDistrict[];
  villages: Village[];
  source: { kind: "remote" | "csv"; name: string; url: string; observedOn: string | null; licence: string; files: Record<string, { sha256: string; rows: number }> };
}

/* ───────────────────────── source 1: remote Parquet ───────────────────────── */

const sha256 = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");

async function fetchBuffer(url: string, attempts = 4): Promise<Buffer> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "zameencheck-lgd-seed/1.0" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      last = e;
      if (i < attempts) {
        const wait = 500 * 2 ** i;
        log(`  retry ${i}/${attempts - 1} for ${path.basename(url)} in ${wait} ms (${(e as Error).message})`);
        await new Promise((r) => setTimeout(r, wait));
      }
    }
  }
  throw last;
}

interface RemoteFile { url: string; sha256: string; size: number; rows: number; observedOn: string }

async function loadRemote(): Promise<Hierarchy> {
  log(`fetching LGD snapshot index ${METADATA_URL}`);
  const meta = JSON.parse((await fetchBuffer(METADATA_URL)).toString("utf8"));
  const files = {} as Record<Dataset, RemoteFile>;
  for (const d of DATASETS) {
    const daily = meta?.datasets?.[d]?.daily;
    if (!daily?.file?.url || !daily.file.sha256) throw new Error(`snapshot index has no "${d}" dataset`);
    files[d] = { url: daily.file.url, sha256: daily.file.sha256, size: daily.file.size, rows: daily.rows, observedOn: daily.observed_on };
  }
  mkdirSync(CACHE, { recursive: true });

  const read = async (d: Dataset) => {
    const f = files[d];
    const cached = path.join(CACHE, path.basename(new URL(f.url).pathname));
    let buf: Buffer | null = existsSync(cached) ? readFileSync(cached) : null;
    if (buf && sha256(buf) !== f.sha256) {
      log(`  cache for ${d} failed checksum — re-downloading`);
      buf = null;
    }
    if (!buf) {
      log(`  downloading ${d} (${(f.size / 1024).toFixed(0)} KB)`);
      buf = await fetchBuffer(f.url);
      const got = sha256(buf);
      if (got !== f.sha256) throw new Error(`${d}: checksum mismatch (expected ${f.sha256.slice(0, 12)}…, got ${got.slice(0, 12)}…)`);
      writeFileSync(cached, buf);
    } else log(`  ${d}: using cached ${path.basename(cached)} (checksum ok)`);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    const rows = (await parquetReadObjects({ file: ab, compressors })) as Record<string, unknown>[];
    if (f.rows && rows.length !== f.rows) throw new Error(`${d}: expected ${f.rows} rows, parsed ${rows.length}`);
    log(`  parsed ${d}: ${rows.length.toLocaleString("en-IN")} rows`);
    return rows;
  };

  const [s, d, sd, v] = [await read("states"), await read("districts"), await read("subdistricts"), await read("villages")];
  return {
    states: s.map((r) => ({ code: lgdCode(r.state_code, "state"), name: normaliseName(String(r.state_name)), local: String(r.state_name_local ?? "").trim(), ut: r.state_or_ut ? r.state_or_ut === "U" : UT_CODES.has(Number(r.state_code)) })),
    districts: d.map((r) => ({ code: lgdCode(r.district_code, "district"), name: normaliseName(String(r.district_name)), state: lgdCode(r.state_code, "state") })),
    subdistricts: sd.map((r) => ({ code: lgdCode(r.subdistrict_code, "sub-district"), name: normaliseName(String(r.subdistrict_name)), district: lgdCode(r.district_code, "district") })),
    villages: v.map((r) => ({ code: lgdCode(r.village_code, "village"), name: normaliseName(String(r.village_name)), sub: lgdCode(r.subdistrict_code, "sub-district") })),
    source: {
      kind: "remote",
      name: "Local Government Directory (LGD), Government of India — via ramSeraph/opendata",
      url: "https://ramseraph.github.io/opendata/lgd/",
      observedOn: files.villages.observedOn,
      licence: "Government Open Data License – India (GODL-India)",
      files: Object.fromEntries(DATASETS.map((k) => [k, { sha256: files[k].sha256, rows: files[k].rows }])),
    },
  };
}

/* ───────────────────────── source 2: local CSV ───────────────────────── */

/** Minimal RFC 4180 parser (quotes, escaped quotes, CRLF). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') (cell += '"'), i++;
        else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += ch;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADER_ALIASES: Record<string, string[]> = {
  state_code: ["state code", "state_code", "statecode", "state lgd code"],
  state_name: ["state name(in english)", "state name (in english)", "state name", "state_name"],
  district_code: ["district code", "district_code", "district lgd code"],
  district_name: ["district name (in english)", "district name(in english)", "district name", "district_name"],
  subdistrict_code: ["sub-district code", "subdistrict code", "subdistrict_code", "sub_district_code", "sub-district lgd code"],
  subdistrict_name: ["sub-district name (in english)", "sub-district name", "subdistrict name", "subdistrict_name", "sub_district_name"],
  village_code: ["village code", "village_code", "village lgd code"],
  village_name: ["village name (in english)", "village name(in english)", "village name", "village_name"],
};

function loadCsv(file: string): Hierarchy {
  if (!existsSync(file)) throw new Error(`no fallback CSV at ${path.relative(ROOT, file)}`);
  log(`reading ${path.relative(ROOT, file)}`);
  const buf = readFileSync(file);
  const rows = parseCsv(buf.toString("utf8").replace(/^﻿/, ""));
  const header = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
  const col: Record<string, number> = {};
  for (const [key, names] of Object.entries(HEADER_ALIASES)) {
    const i = header.findIndex((h) => names.includes(h));
    if (i < 0) throw new Error(`CSV is missing a "${names[0]}" column (have: ${header.join(", ")})`);
    col[key] = i;
  }
  const states = new Map<number, State>(), districts = new Map<number, District>(), subs = new Map<number, SubDistrict>();
  const villages: Village[] = [];
  let bad = 0;
  rows.forEach((r, i) => {
    try {
      const sc = lgdCode(r[col.state_code], "state"), dc = lgdCode(r[col.district_code], "district");
      const sdc = lgdCode(r[col.subdistrict_code], "sub-district"), vc = lgdCode(r[col.village_code], "village");
      if (!states.has(sc)) states.set(sc, { code: sc, name: normaliseName(r[col.state_name]), local: "", ut: UT_CODES.has(sc) });
      if (!districts.has(dc)) districts.set(dc, { code: dc, name: normaliseName(r[col.district_name]), state: sc });
      if (!subs.has(sdc)) subs.set(sdc, { code: sdc, name: normaliseName(r[col.subdistrict_name]), district: dc });
      villages.push({ code: vc, name: normaliseName(r[col.village_name]), sub: sdc });
    } catch (e) {
      if (bad++ < 5) log(`  skipping CSV row ${i + 2}: ${(e as Error).message}`);
    }
    if ((i + 1) % 100_000 === 0) progress("parsing CSV rows", i + 1, rows.length);
  });
  if (bad) log(`  skipped ${bad} malformed CSV rows`);
  log(`  parsed ${villages.length.toLocaleString("en-IN")} villages from CSV`);
  return {
    states: [...states.values()],
    districts: [...districts.values()],
    subdistricts: [...subs.values()],
    villages,
    source: { kind: "csv", name: "Local Government Directory (LGD) village report — local CSV", url: path.relative(ROOT, file), observedOn: null, licence: "Government Open Data License – India (GODL-India)", files: { villages: { sha256: sha256(buf), rows: villages.length } } },
  };
}

/* ───────────────────────── validate + write ───────────────────────── */

const byName = (a: { name: string; code: number }, b: { name: string; code: number }) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.code - b.code;
const dedupe = <T extends { code: number }>(xs: T[], what: string) => {
  const m = new Map<number, T>();
  for (const x of xs) {
    if (m.has(x.code)) log(`  duplicate ${what} code ${x.code} — keeping first`);
    else m.set(x.code, x);
  }
  return [...m.values()];
};

function validate(h: Hierarchy) {
  h.states = dedupe(h.states, "state");
  h.districts = dedupe(h.districts, "district");
  h.subdistricts = dedupe(h.subdistricts, "sub-district");
  h.villages = dedupe(h.villages, "village");
  const S = new Set(h.states.map((s) => s.code)), D = new Set(h.districts.map((d) => d.code)), SD = new Set(h.subdistricts.map((s) => s.code));
  const orphan = { districts: 0, subdistricts: 0, villages: 0 };
  h.districts = h.districts.filter((d) => S.has(d.state) || (orphan.districts++, false));
  h.subdistricts = h.subdistricts.filter((s) => D.has(s.district) || (orphan.subdistricts++, false));
  h.villages = h.villages.filter((v) => SD.has(v.sub) || (orphan.villages++, false));
  if (orphan.districts + orphan.subdistricts + orphan.villages) log(`  dropped orphans (parent code missing): ${JSON.stringify(orphan)}`);
  if (h.states.length < 30 || h.villages.length < 1000) log(`  ⚠ unusually small dataset (${h.states.length} states, ${h.villages.length} villages) — check the source`);
}

function writeTree(h: Hierarchy) {
  const tmp = `${OUT}.tmp-${process.pid}`;
  rmSync(tmp, { recursive: true, force: true });
  for (const dir of ["districts", "subdistricts", "villages"]) mkdirSync(path.join(tmp, dir), { recursive: true });
  const put = (rel: string, data: unknown) => writeFileSync(path.join(tmp, rel), JSON.stringify(data));

  const distBy = new Map<number, District[]>(), subBy = new Map<number, SubDistrict[]>(), vilBy = new Map<number, Village[]>();
  const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);
  for (const d of h.districts) push(distBy, d.state, d);
  for (const s of h.subdistricts) push(subBy, s.district, s);
  for (const v of h.villages) push(vilBy, v.sub, v);

  put(
    "states.json",
    [...h.states].sort(byName).map((s) => ({ c: s.code, n: s.name, ...(s.local && s.local.toUpperCase() !== s.name.toUpperCase() ? { l: s.local } : {}), ut: s.ut, d: distBy.get(s.code)?.length ?? 0 })),
  );
  for (const [state, ds] of distBy) put(`districts/${state}.json`, ds.sort(byName).map((d) => [d.code, d.name, subBy.get(d.code)?.length ?? 0]));
  for (const [district, ss] of subBy) put(`subdistricts/${district}.json`, ss.sort(byName).map((s) => [s.code, s.name, vilBy.get(s.code)?.length ?? 0]));

  const shards = [...vilBy.entries()];
  let largest = { code: 0, bytes: 0 };
  shards.forEach(([sub, vs], i) => {
    const json = JSON.stringify(vs.sort(byName).map((v) => [v.code, v.name]));
    if (json.length > largest.bytes) largest = { code: sub, bytes: json.length };
    writeFileSync(path.join(tmp, `villages/${sub}.json`), json);
    if ((i + 1) % 250 === 0 || i + 1 === shards.length) progress("writing village shards", i + 1, shards.length);
  });

  const counts = { states: h.states.length, districts: h.districts.length, subDistricts: h.subdistricts.length, villages: h.villages.length, villageShards: shards.length };
  put("meta.json", { version: 1, source: h.source, counts, largestVillageShard: largest });

  // Atomic swap: readers never see a half-written tree.
  const old = `${OUT}.old-${process.pid}`;
  if (existsSync(OUT)) renameSync(OUT, old);
  renameSync(tmp, OUT);
  rmSync(old, { recursive: true, force: true });
  return counts;
}

/* ───────────────────────── verify ───────────────────────── */

function verify() {
  const metaFile = path.join(OUT, "meta.json");
  if (!existsSync(metaFile)) fail(`nothing to verify — ${path.relative(ROOT, OUT)} does not exist. Run: npm run seed:lgd`);
  const meta = JSON.parse(readFileSync(metaFile, "utf8"));
  const states = JSON.parse(readFileSync(path.join(OUT, "states.json"), "utf8")) as { c: number; n: string; d: number }[];
  let districts = 0, subs = 0, villages = 0, bytes = 0, maxBytes = 0, problems = 0;
  for (const s of states) {
    const ds = JSON.parse(readFileSync(path.join(OUT, `districts/${s.c}.json`), "utf8")) as [number, string, number][];
    if (ds.length !== s.d) problems++, log(`  ✖ ${s.n}: ${ds.length} districts, header says ${s.d}`);
    districts += ds.length;
    for (const [dc, , nSub] of ds) {
      const f = path.join(OUT, `subdistricts/${dc}.json`);
      const ss = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as [number, string, number][]) : [];
      if (ss.length !== nSub) problems++;
      subs += ss.length;
      for (const [sc, , nVil] of ss) {
        const vf = path.join(OUT, `villages/${sc}.json`);
        if (!nVil) continue;
        const size = statSync(vf).size;
        bytes += size;
        maxBytes = Math.max(maxBytes, size);
        const vs = JSON.parse(readFileSync(vf, "utf8")) as [number, string][];
        if (vs.length !== nVil) problems++;
        villages += vs.length;
      }
    }
  }
  const shardFiles = readdirSync(path.join(OUT, "villages")).length;
  console.log(`\nLGD location hierarchy — ${path.relative(ROOT, OUT)}`);
  console.table({
    "States / UTs": { expected: meta.counts.states, found: states.length },
    Districts: { expected: meta.counts.districts, found: districts },
    "Sub-districts": { expected: meta.counts.subDistricts, found: subs },
    Villages: { expected: meta.counts.villages, found: villages },
  });
  console.log(`village shards: ${shardFiles.toLocaleString("en-IN")} files · ${(bytes / 1048576).toFixed(1)} MB total · avg ${(bytes / shardFiles / 1024).toFixed(1)} KB · largest ${(maxBytes / 1024).toFixed(0)} KB`);
  console.log(`source: ${meta.source.name}${meta.source.observedOn ? ` · snapshot ${meta.source.observedOn}` : ""}`);
  const ok = problems === 0 && states.length === meta.counts.states && villages === meta.counts.villages;
  console.log(ok ? "✔ hierarchy consistent" : `✖ ${problems} inconsistencies`);
  if (!ok) process.exit(1);
}

/* ───────────────────────── main ───────────────────────── */

async function main() {
  if (argv.includes("--verify")) return verify();
  const forced = flag("source");
  if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY && forced !== "csv") log("note: HTTPS_PROXY is set; on Node 22 run with NODE_USE_ENV_PROXY=1 so fetch uses it");

  let h: Hierarchy;
  if (forced === "csv") {
    try {
      h = loadCsv(CSV_FALLBACK);
    } catch (e) {
      return fail((e as Error).message);
    }
  } else {
    try {
      h = await loadRemote();
    } catch (e) {
      if (forced === "remote") return fail(`remote source failed: ${(e as Error).message}`);
      log(`remote source unavailable (${(e as Error).message}) — falling back to ${path.relative(ROOT, CSV_FALLBACK)}`);
      try {
        h = loadCsv(CSV_FALLBACK);
      } catch (e2) {
        return fail(`${(e2 as Error).message}. Connect to the internet or place an LGD village export at data/lgd_villages.csv.`);
      }
    }
  }
  log("validating hierarchy");
  validate(h);
  log(`writing shards → ${path.relative(ROOT, OUT)}`);
  const counts = writeTree(h);
  log(`done: ${counts.states} states/UTs · ${counts.districts} districts · ${counts.subDistricts.toLocaleString("en-IN")} sub-districts · ${counts.villages.toLocaleString("en-IN")} villages`);
  verify();
}

main().catch((e) => fail((e as Error).message ?? String(e)));
