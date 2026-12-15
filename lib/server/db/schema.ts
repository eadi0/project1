import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Postgres + PostGIS schema (Drizzle ORM). Mirrors the domain model in
 * lib/types/domain.ts. Host on AWS RDS in ap-south-1 (Mumbai) for DPDP data residency.
 *
 *   npm run db:generate   → writes SQL migrations to ./drizzle
 *   npm run db:migrate    → applies them (needs DATABASE_URL)
 */

export const roleEnum = pgEnum("user_role", ["BUYER", "ADVOCATE", "SURVEYOR", "STAFF", "ADMIN"]);
export const kycStatusEnum = pgEnum("kyc_status", ["NONE", "REQUESTED", "APPROVAL_PENDING", "APPROVED", "REJECTED"]);
export const paymentStatusEnum = pgEnum("payment_status", ["CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"]);

/**
 * PostGIS geometry column with an explicit type + SRID (4326 = WGS84 lat/lng).
 * Values are read/written as GeoJSON via ST_AsGeoJSON / ST_GeomFromGeoJSON in queries;
 * the column itself is typed as a WKT/EWKT string for raw inserts, e.g. 'SRID=4326;POINT(73.85 18.52)'.
 */
const geom = (kind: "Point" | "Polygon" | "MultiPolygon") =>
  customType<{ data: string; driverData: string }>({ dataType: () => `geometry(${kind}, 4326)` });

const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts("created_at").notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").notNull().unique(), // E.164, e.g. +919876543210
  name: text("name"),
  email: text("email"),
  role: roleEnum("role").notNull().default("BUYER"),
  preferredLang: text("preferred_lang").notNull().default("en"),
  kycStatus: kycStatusEnum("kyc_status").notNull().default("NONE"),
  kycRequestId: text("kyc_request_id"),
  createdAt: created(),
  lastLoginAt: ts("last_login_at"),
  deletedAt: ts("deleted_at"), // DPDP erasure: row is scrubbed, kept as a tombstone
});

/** Land parcels with real geometry so we can run spatial queries (nearby plots, overlaps, buffers). */
export const parcels = pgTable(
  "parcels",
  {
    id: text("id").primaryKey(),
    ulpin: text("ulpin").unique(),
    stateCode: text("state_code").notNull(),
    district: text("district").notNull(),
    taluka: text("taluka").notNull(),
    village: text("village").notNull(),
    surveyNo: text("survey_no").notNull(),
    hissa: text("hissa"),
    areaSqm: integer("area_sqm"),
    landClass: text("land_class"),
    centroid: geom("Point")("centroid"),
    /** Parcel boundary (village cadastral / Bhu-Naksha polygon). */
    boundary: geom("MultiPolygon")("boundary"),
    record: jsonb("record"), // full LandRecord snapshot from the state portal
    lastFetchedFrom: text("last_fetched_from"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("parcels_centroid_gix").using("gist", t.centroid),
    index("parcels_boundary_gix").using("gist", t.boundary),
    index("parcels_lookup_idx").on(t.stateCode, t.district, t.taluka, t.village, t.surveyNo),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id").references(() => users.id),
    parcelId: text("parcel_id").references(() => parcels.id),
    stateCode: text("state_code").notNull(),
    products: text("products").array().notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    /** Full Order document (stages, checklist, certificate…) while the schema settles. */
    data: jsonb("data").notNull(),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("orders_user_idx").on(t.userId)],
);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: text("order_id").references(() => orders.id),
  provider: text("provider").notNull().default("razorpay"),
  providerOrderId: text("provider_order_id").notNull().unique(),
  providerPaymentId: text("provider_payment_id"),
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
  status: paymentStatusEnum("status").notNull().default("CREATED"),
  /** True when part of the amount is parked in a Razorpay Route on-hold transfer (escrow). */
  escrow: boolean("escrow").notNull().default(false),
  raw: jsonb("raw"),
  createdAt: created(),
});

/** Deeds and ID proofs live in S3 (ap-south-1, KMS-encrypted). Only metadata is stored here. */
export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: text("order_id").references(() => orders.id),
  ownerId: uuid("owner_id").references(() => users.id),
  kind: text("kind").notNull(),
  s3Key: text("s3_key").notNull().unique(),
  sha256: text("sha256"),
  sizeBytes: integer("size_bytes"),
  esignDocumentId: text("esign_document_id"),
  createdAt: created(),
  deletedAt: ts("deleted_at"),
});

/** DPDP Act 2023: one row per consent grant / withdrawal, never updated. */
export const consents = pgTable("consents", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id),
  orderId: text("order_id"),
  noticeVersion: text("notice_version").notNull(),
  purposes: text("purposes").array().notNull(),
  declined: text("declined").array().notNull().default(sql`'{}'::text[]`),
  grantedAt: ts("granted_at").notNull().defaultNow(),
  withdrawnAt: ts("withdrawn_at"),
});

/** Append-only audit trail. Grant the app role INSERT + SELECT only. */
export const auditLogs = pgTable("audit_logs", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  at: ts("at").notNull().defaultNow(),
  actorId: uuid("actor_id"),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  detail: jsonb("detail"),
});
