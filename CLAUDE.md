# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

ZameenCheck is a buyer-side land due-diligence app for India (Next.js App Router + React 19 + Tailwind/shadcn + Zod). It is a demo build: land records, owners and partners are fictitious, and payments are test mode. `README.md` has the screen-by-screen product description and the full rule-pack JSON shape.

## Next.js version warning (from AGENTS.md)

This project uses Next.js 16, which has breaking changes from older versions (APIs, conventions, file layout). Before writing Next-specific code, read the relevant guide in `node_modules/next/dist/docs/` and heed deprecation notices. `next dev` rewrites `AGENTS.md`; commit that block if it reappears in the diff rather than deleting it. Follow any upgrade reminders the Next CLI prints, unless the user has declined upgrades.

## Commands

```bash
npm install
npm run dev               # http://localhost:3000
npm run build && npm start
npm run typecheck         # tsc for the Next app (excludes scripts/ and static-demo/)
npm run typecheck:static  # tsc for the static-demo build
npm run test:rules        # the test suite (see below)
npm run build:static      # single-file HTML build → dist-static/
```

Data-generation scripts (network-dependent, rarely needed):

```bash
npm run seed:lgd                      # rebuild public/data/locations from the LGD snapshot (cached in .cache/)
npm run seed:lgd -- --source=csv      # offline, from data/lgd_villages.csv
npm run verify:lgd                    # re-read shards and print counts
npm run build:boundaries              # rebuild public/data/boundaries (add -- --check for stats only)
```

Optional env: `CERT_SIGNING_SECRET` (HMAC key for Title Certificates; a dev default is used otherwise).

### Tests

There is no test framework. `scripts/verify-rule-packs.ts` (run via `tsx`) is the whole suite: it validates every rule pack and `data/state-land-rules.json` against their Zod schemas, regenerates `lib/rule-packs/rule-pack.schema.json`, and runs scenario assertions (`check(cond, msg)`) over the rule engine, landed-cost calculator, state-rules engine, quick-check prescreen, indicative cost and doc extraction. It exits non-zero on any failure. There is no way to run a single scenario; to focus on one, temporarily comment out others or run a scratch `npx tsx` script that imports the module under test (the `@/` alias works under `tsx`). Commit the regenerated `rule-pack.schema.json` if it changes.

## Architecture

### Two separate rule systems

- **Record-level rule packs** (`lib/rule-engine/` + `lib/rule-packs/*.json`): only Maharashtra and Karnataka. A pack is validated by the Zod `RulePackSchema` in `lib/rule-engine/schema.ts` (source of truth). `facts.ts` derives facts (`buyer.profile`, `land.class`, `land.tenure`, …) from a `LandRecord` + buyer profile; `conditions.ts` evaluates the `all/any/not` + `{fact, op, value}` DSL; `eligibility.ts` produces PASS/ACTION/BLOCK findings and a verdict; `cost.ts` computes landed cost and holds `PRICING`. `registry.ts` loads packs (throws on invalid packs at import) and lists `UPCOMING_STATES`. UI labels such as "7/12" vs "RTC" come from each pack's `terminology`, so screens stay state-agnostic. Adding a state is data-only (see README "Adding a state").
- **Pan-India state rules** (`lib/state-rules/` + `data/state-land-rules.json`): one entry per State/UT keyed by numeric **LGD state code**, answering generic "may this buyer kind acquire this land kind here" questions without a parcel. Server code imports `lib/state-rules/index.ts`; client components must use the lazy loader in `lib/state-rules/client.ts` to keep the 36-state file out of the main bundle. `lgdCodeForRulePack("MH")` bridges the two systems.

### Domain and data

- `lib/types/domain.ts` is the state-agnostic domain model (`LandRecord`, `Order`, `Stage`, `Verdict`, `Localized`, …).
- `lib/data/land-records.ts` holds the mock records (`LAND_RECORDS`, `getRecordById`). Everything else derives from them: `lib/intel/` (plot intelligence, `buildPlotCard`), `lib/geo/datasets.ts` (map GeoJSON built from the same records and verdicts so the map can't disagree with a report).
- `lib/store/orders.ts` is an in-memory order repository on `globalThis.__zcStore`, with the 6-stage state machine, DPDP consent gating and HMAC certificate sealing. It is a designated production swap-point (Postgres), as are land-records connectors, payments, eSign and uploads (see README "Production swap-points").
- `lib/deal/` holds milestone escrow, evidence and schedule logic for the deal tracker.

### Location hierarchy and boundaries (large static data)

- `public/data/locations/` (~37 MB with boundaries) holds LGD shards: `states.json`, `districts/{state}.json`, `subdistricts/{district}.json`, `villages/{subdistrict}.json`, written by `seed-lgd-locations.ts`. Codes are official LGD codes and are never renumbered. Don't hand-edit these; regenerate them.
- `lib/locations/server.ts` reads the shards for `/api/locations/*`; `lib/locations/client.ts` fetches them in the browser through a swappable `LocationSource` (`setLocationSource`).
- `public/data/boundaries/` uses a compact non-GeoJSON format (documented at the top of `scripts/build-india-boundaries.mjs`), read via `lib/geo/boundaries.ts` with a swappable `BoundarySource`.

### Shared client state

`components/providers.tsx` wraps the app in `I18nProvider` (en/mr/hi dictionaries in `lib/i18n/`), `TooltipProvider`, `SelectedParcelProvider` (`lib/parcel/context.tsx`: the buyer's active plot shared across all tabs and persisted in localStorage) and `GlossaryProvider` (`<Term>` tooltips + drawer backed by `lib/data/glossary.ts`). Translatable content uses `Localized` objects (`{ en, mr, hi }`).

### API layer

`app/api/*/route.ts` are thin handlers over `lib/`. `lib/api/client.ts` is the typed client used by components; `lib/api/http.ts` has the response helpers; `lib/api/lookup-response.ts` builds lookup payloads shared by the route and the static build.

### Static single-file build (`static-demo/`)

A Vite build that runs the same components with no server. Keep this working when changing app code:
- `static-demo/vite.config.ts` aliases `next/link`, `next/navigation`, `next/server` and `node:crypto` to shims in `static-demo/shims/`, so app code may only use the parts of those APIs the shims implement.
- `api-shim.ts` intercepts `fetch('/api/...')` and calls the real route handlers in the browser (orders persist to localStorage). A new API route must be added to its `route()` table.
- `pages.tsx` mirrors each `app/**/page.tsx` server page's data prep; `router.ts` is a hash router whose routes and aliases mirror `next.config.ts` redirects. A new page needs entries in both.
- `location-source.ts` / `boundary-source.ts` bundle a subset of the static data (all states/districts/sub-districts, villages only for the Pune and Bengaluru hub districts).
- `process.env.NEXT_PUBLIC_ZC_STATIC === "1"` identifies the static build at runtime.

## Conventions

- Import alias `@/*` maps to the repo root.
- Verdict wording: any `BLOCK` → "Red Flag — Do Not Pay Token"; any `ACTION` → "Needs Action"; else "Clear".
- Compliance behaviour is load-bearing: DPDP consent is itemised and un-pre-ticked per purpose, with uploads blocked server-side once consent is withdrawn. Partners see buyer initials only. Advocates are framed as "Empanelled Advocates" (Bar Council rules), so the platform must not read as practising law.
