# ZameenCheck — The Buyer's Shield

Buyer-side land due diligence, state-rule compliance and title verification for India.
Launch rule packs: **Maharashtra (Pune)** and **Karnataka (Bengaluru)**.

> Demo build: land records, owners and partners are fictitious. Payments run in test mode.

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
npm run test:rules     # validate rule packs + engine scenario tests
npm run build && npm start
```

Every third-party service is optional: with no keys the app runs in demo mode. To connect real services
(Postgres/PostGIS, Redis, SMS OTP, Razorpay, Digio KYC/eSign, S3, SES, Algolia, Mapbox, PostHog, Sentry),
see [`docs/SETUP.md`](docs/SETUP.md) and [`.env.example`](.env.example).

Locally without MSG91 keys, `/login` prints the OTP in the dev-server log.

## Screens

| Route | What it does |
|---|---|
| `/` | Instant plot lookup in 3 modes: State → District → Taluka → Village → Survey/Gat, 14-char ULPIN (Bhu-Aadhaar), or interactive map pin drop. Trust strip. |
| `/report/quick?id=` | Free Quick Check: Record-of-Rights summary, unit converter (sq.ft / acre / guntha / hectare), map-to-record match, encumbrance/mutation/litigation history, and the **"Can I buy this?"** eligibility engine for Resident Indian / Non-Farmer / Agriculturist / NRI-OCI. |
| `/calculator` | Total landed cost: stamp duty on max(deal price, circle rate), slab logic, cess/surcharge, registration fee caps, women's concession, TDS u/s 194-IA (and 195 for NRI sellers), legal & survey fees. |
| `/deal-tracker` | Order the ₹7,999 30-year title report and ₹3,499 ground survey behind DPDP consent, then track 6 stages: record pull → 30-yr EC → e-Courts → advocate sign-off → SRO registration → post-sale mutation. Sample signed report modal (print/PDF). |
| `/login` | Phone OTP login (MSG91). |
| `/admin` | Back office for staff / advocates / admins: orders, escrow state, service connection status. |
| `/partner-portal` | Empanelled advocate workbench (12-point checklist with rule-engine hints, HMAC-sealed Title Certificate with verification) and surveyor workbench. |

Language toggle (English / मराठी / हिन्दी / ಕನ್ನಡ — Kannada covers navigation and login so far) and the jargon helper (`<Term>` tooltips + Glossary drawer) are global.

## Folder structure

```
app/
  layout.tsx, globals.css, page.tsx           Home & lookup
  report/quick/page.tsx                       Quick Check
  calculator/page.tsx                         Landed cost
  deal-tracker/page.tsx                       Orders & timeline
  partner-portal/page.tsx                     Advocate / surveyor workbench
  api/lookup/route.ts                         GET ?id | ?mode=hierarchy|ulpin|pin|geography|parcels
  api/eligibility/route.ts                    POST {recordId, buyerProfile}
  api/calculate-cost/route.ts                 POST CostInput
  api/orders/route.ts                         GET list · POST create (consent-gated)
  api/orders/[id]/route.ts                    GET (+cert verification) · PATCH workflow actions
  api/rule-packs/route.ts                     GET live + upcoming states
components/
  ui/            shadcn/ui primitives (button, card, badge, dialog, sheet, tabs, tooltip, checkbox…)
  layout/        header, footer, language toggle, trust strip
  glossary/      GlossaryProvider + drawer, <Term> tooltip
  lookup/        plot search (3 modes), schematic map pin picker
  report/        quick report, area converter, eligibility checker, finding card, parcel shape
  calculator/    cost calculator
  deal/          order form, deal timeline, sample report modal, certificate view
  partner/       advocate & surveyor workbenches, checklist hints
  consent/       DPDP consent block, consent-gated document upload
  status/        traffic-light verdict badges/banners
lib/
  types/domain.ts            State-agnostic domain model
  rule-engine/               schema.ts (Zod rule-pack schema) · facts · conditions · eligibility · cost
  rule-packs/                maharashtra.json · karnataka.json · registry.ts · rule-pack.schema.json (generated)
  data/                      mock land records · glossary · 12-point checklist · consent purposes · partners
  store/orders.ts            order repository + stage state machine + certificate sealing
  i18n/                      dictionaries (en/mr/hi) + provider
  api/                       HTTP helpers, typed client, lookup response builder
scripts/verify-rule-packs.ts  schema validation + scenario tests

lib/server/                  server-only integrations (each one falls back to demo mode without keys)
  env.ts                     typed env vars + which services are connected
  db/                        Drizzle schema (Postgres + PostGIS) and client  · migrations in ./drizzle
  redis.ts, rate-limit.ts    Upstash cache / KV and rate limits
  auth/                      phone OTP + signed session cookie
  payments/                  Razorpay orders, webhooks, Route escrow hold/release
  kyc/digio.ts               DigiLocker / Aadhaar eKYC and Aadhaar eSign
  storage/s3.ts              presigned uploads to a private S3 bucket (ap-south-1)
  notify/                    MSG91 SMS + WhatsApp, Amazon SES email
  search/algolia.ts          parcel search (falls back to local search)
proxy.ts                     API rate limit + /admin gate (Next 16 "proxy", formerly middleware)
instrumentation*.ts          Sentry + PostHog (analytics only after opt-in)
```

## State Rule Pack schema (v1.x)

Source of truth: `lib/rule-engine/schema.ts` (Zod). `npm run test:rules` regenerates
`lib/rule-packs/rule-pack.schema.json` for editor autocompletion.

```jsonc
{
  "schemaVersion": "1.0",
  "stateCode": "MH",                       // ISO-like 2-letter code
  "stateName": { "en": "...", "mr": "...", "hi": "..." },
  "version": "2026.2", "effectiveFrom": "2026-04-01", "lastReviewed": "...", "reviewedBy": "...",
  "launchCities": ["Pune"],
  "terminology": {                         // drives every label in the UI
    "recordOfRights": {...}, "mutation": {...}, "surveyNumberLabel": {...}, "circleRate": {...},
    "encumbranceSource": "...", "landRecordsPortal": "...", "registrationPortal": "...", "municipalRecord": {...}
  },
  "stampDuty": {
    "basis": "HIGHER_OF_CONSIDERATION_AND_CIRCLE_RATE",
    "genderConcession": { "femaleSoleRebatePct": 1, "jointWithFemaleRebatePct": 0, "note": {...} },
    "registrationFee": { "ratePct": 1, "cap": 30000, "min": 100 },
    "documentHandlingCharges": 2000, "mutationFee": 1000
  },
  "zones": [{
    "id": "MH-PUNE-PMC", "name": {...}, "district": "Pune", "city": "Pune",
    "localBody": "MUNICIPAL_CORPORATION", "isRural": false,
    "stampDutySlabs": [{ "upTo": null, "ratePct": 5 }],          // KA uses 3 value slabs
    "surcharges": [{ "id": "metro-cess", "label": {...}, "basis": "DUTIABLE_VALUE" | "STAMP_DUTY", "ratePct": 1 }]
  }],
  "fragmentation": { "enabled": true, "actName": "...", "standardAreaSqm": { "DRY": 2023.4, "IRRIGATED": 1011.7 }, "note": {...} },
  "localAreaUnits": [{ "code": "guntha", "label": {...}, "sqm": 101.17 }],
  "rules": [{
    "id": "MH-NRI-AGRI-001",
    "category": "BUYER_ELIGIBILITY" | "LAND_USE" | "TENURE" | "TITLE" | "SURVEY" | "APPROVALS",
    "buyerProfiles": ["NRI_OCI"],          // omit → property-level rule for all buyers
    "when": { "all": [ { "fact": "land.class", "op": "eq", "value": "AGRICULTURAL" } ] },
    "severity": "PASS" | "ACTION" | "BLOCK",
    "title": {...}, "message": {...}, "remedy": {...},
    "legalRef": "FEMA 1999 r/w FEM (Non-Debt Instruments) Rules, 2019",
    "glossary": ["na-conversion"]
  }],
  "disclaimers": [{...}]
}
```

Conditions are a small declarative DSL: `all` / `any` / `not` over
`{ fact, op, value }` with ops `eq neq in nin lt lte gt gte isTrue isFalse isNull`.
Facts (`buyer.profile`, `land.class`, `land.tenure`, `land.belowStandardArea`,
`land.khataType`, `land.bankChargeCount`, `land.pendingLitigationCount`, …) are derived in
`lib/rule-engine/facts.ts`.

**Verdicts:** any `BLOCK` → 🔴 *Red Flag — Do Not Pay Token*; any `ACTION` → 🟠 *Needs Action*; else 🟢 *Clear*.

### Adding a state (UP, Telangana, Tamil Nadu, Gujarat…)

1. Create `lib/rule-packs/<state>.json` against the schema.
2. Add it to `SOURCES` in `lib/rule-packs/registry.ts` and remove it from `UPCOMING_STATES`.
3. Connect that state's land-record source in `lib/data` (same `LandRecord` shape).
4. `npm run test:rules`. No UI changes are needed.

## Compliance notes

- **DPDP Act 2023:** itemised, un-pre-ticked consent per purpose before any order/upload;
  consent record (notice version, timestamp, declined purposes) stored on the order;
  uploads blocked server-side once consent is withdrawn; withdrawal erases buyer-uploaded files;
  partners see buyer initials only.
- **Bar Council framing:** advocates are "Empanelled Advocates" issuing opinions in their own name;
  the platform does not practise law or advertise individual advocates.
- Rule outputs are informational and reviewed monthly; confirm final duty on IGR Maharashtra / Kaveri 2.0.

## Production swap-points

`lib/store/orders.ts` (in-memory → Postgres), `lib/data/land-records.ts` (mock → Mahabhumi /
Bhoomi / IGR / Kaveri / e-Courts connectors), payment ref (test → gateway), certificate seal
(HMAC → advocate Aadhaar eSign via a CCA-licensed ESP), uploads (hash-only → encrypted object storage in India).
