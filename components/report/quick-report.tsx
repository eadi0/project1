"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  Building2,
  GitFork,
  LayoutDashboard,
  Radar,
  Calculator,
  CheckCircle2,
  Clock,
  FileSearch,
  Fingerprint,
  Gavel,
  Landmark,
  MapPin,
  Ruler,
  Scale,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VerdictBanner, VerdictBadge } from "@/components/status/verdict";
import { Term } from "@/components/glossary/term";
import { AreaConverter } from "./area-converter";
import { EligibilityChecker } from "./eligibility-checker";
import { FindingCard } from "./finding-card";
import { ParcelShape } from "./parcel-shape";
import { BoundaryTwinPanel } from "@/components/intel/boundary-twin";
import { FamilyTreeGraph } from "@/components/intel/family-tree";
import { HazardRadarPanel } from "@/components/intel/hazard-radar";
import { StateRulesTab } from "@/components/state-rules/state-rules-tab";
import { useStateTerminology } from "@/lib/state-rules/client";
import type { LookupResponse } from "@/lib/api/lookup-response";
import type { LandClass, Tenure } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import { parcelFromRecord, useSelectedParcel } from "@/lib/parcel/context";
import { cn, formatDate, formatINR, formatINRCompact, formatNumber } from "@/lib/utils";

const CLASS_LABEL: Record<LandClass, string> = {
  AGRICULTURAL: "Agricultural",
  NA_RESIDENTIAL: "NA — Residential",
  NA_COMMERCIAL: "NA — Commercial",
  NA_INDUSTRIAL: "NA — Industrial",
};
const TENURE_LABEL: Record<Tenure, string> = {
  OCCUPANT_CLASS_I: "Occupant Class-I (freely transferable)",
  OCCUPANT_CLASS_II: "Occupant Class-II (restricted)",
  GOVT_GRANTED: "Government grant (restricted)",
  FREEHOLD: "Freehold",
};

export type WorkspaceTab = "overview" | "twin" | "family" | "hazard" | "rules";

export function QuickReport({ data, initialTab = "overview" }: { data: LookupResponse; initialTab?: WorkspaceTab }) {
  const { t, L } = useI18n();
  const { record, context, propertyCheck, intel } = data;
  const missingHeirs = intel.familyTree.filter((n) => n.status === "MISSING_RELEASE").length;
  const hazardHits = intel.hazards.filter((h) => h.status !== "CLEAR").length;
  const survey = record.hissa ? `${record.surveyNo}/${record.hissa}` : record.surveyNo;
  const variance = ((record.mapMatch.mapAreaSqm - record.mapMatch.recordAreaSqm) / record.mapMatch.recordAreaSqm) * 100;
  // Glossary links follow the state's own revenue vocabulary (7/12 & Ferfar, RTC & MR, …).
  const terms = useStateTerminology(record.lgd?.stateCode);
  const rorTerm = terms.recordOfRights.glossaryId ?? (record.stateCode === "KA" ? "rtc" : "seven-twelve");
  const mutTerm = terms.mutationRecord.glossaryId ?? (record.stateCode === "KA" ? "mutation" : "ferfar");
  // Opening a report makes this the active plot for every other tab.
  const { setParcel } = useSelectedParcel();
  React.useEffect(() => setParcel(parcelFromRecord(record, data.matchedBy === "id" ? "report" : "lookup")), [record, data.matchedBy, setParcel]);

  return (
    <div className="container py-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <FileSearch className="size-4" /> {t("report.title")} · {L(context.stateName)}
          </p>
          <h1 className="mt-1.5 text-3xl font-extrabold text-brand-900 sm:text-4xl">
            {record.village}, {record.taluka}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>
              {L(context.terminology.surveyNumberLabel)} <span className="num rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-brand-800">{survey}</span>
            </span>
            <span>{record.district} district</span>
            <span>
              <Term id="ulpin">ULPIN</Term> <span className="num rounded-md bg-slate-100 px-1.5 py-0.5 text-brand-800">{record.ulpin}</span>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <Button variant="outline" asChild>
            <Link href={`/calculator?record=${record.id}`}>
              <Calculator /> {t("report.calcCta")}
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/deal-tracker?record=${record.id}`}>
              <Gavel /> {t("report.orderCta")}
            </Link>
          </Button>
        </div>
      </motion.div>

      <div className="mt-6 min-h-[10.8125rem] sm:min-h-[8.0625rem] xl:min-h-0">
        <VerdictBanner verdict={propertyCheck.verdict}>
          <p className="mt-2 text-xs text-muted-foreground">
            {propertyCheck.counts.BLOCK} red flag · {propertyCheck.counts.ACTION} needs action · {propertyCheck.counts.PASS} clear — evaluated against the{" "}
            {L(context.stateName)} rule pack v{context.rulePackVersion}. {t("report.source")}: {record.lastFetchedFrom} ({formatDate(record.lastUpdated)}).
          </p>
        </VerdictBanner>
      </div>

      <Tabs defaultValue={initialTab} className="mt-6">
        <div className="sticky top-[calc(4rem+var(--plotbar,0px))] z-20 -mx-5 border-b border-slate-200/70 bg-background/85 px-5 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <TabsList className="no-scrollbar flex h-11 w-full justify-start gap-1 overflow-x-auto rounded-xl bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/70 sm:w-auto sm:justify-center">
            <WsTab value="overview" icon={LayoutDashboard} label={t("ws.overview")} />
            <WsTab value="twin" icon={Box} label={t("ws.twin")} dot={intel.boundary.encroachments.length ? "flag" : record.mapMatch.status !== "MATCH" ? "action" : undefined} />
            <WsTab value="family" icon={GitFork} label={t("ws.family")} dot={missingHeirs ? "flag" : undefined} />
            <WsTab value="hazard" icon={Radar} label={t("ws.hazard")} dot={intel.hazards.some((h) => h.status === "AFFECTED") ? "flag" : hazardHits ? "action" : undefined} />
            <WsTab value="rules" icon={Scale} label={t("ws.rules")} />
          </TabsList>
        </div>

        <TabsContent value="twin" className="mt-6">
          <BoundaryTwinPanel record={record} intel={intel} />
        </TabsContent>
        <TabsContent value="family" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GitFork className="size-5" /> {t("ws.family")}
              </CardTitle>
              <CardDescription>
                Everyone with a legal claim on this land — owners on the <Term id={rorTerm}>{L(context.terminology.recordOfRights)}</Term>, their heirs and predecessors.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FamilyTreeGraph nodes={intel.familyTree} stateCode={record.stateCode} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="rules" className="mt-6">
          <StateRulesTab stateCode={record.lgd?.stateCode} />
        </TabsContent>
        <TabsContent value="hazard" className="mt-6">
          <HazardRadarPanel record={record} intel={intel} />
        </TabsContent>

        <TabsContent value="overview" className="mt-6">
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Landmark className="size-5" /> {t("report.ror")}
              </CardTitle>
              <CardDescription>
                From the digitally-signed <Term id={rorTerm}>{L(context.terminology.recordOfRights)}</Term>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Users className="size-3.5" /> {t("report.owners")}
                </p>
                <div className="overflow-hidden rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/70 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Name</th>
                        <th className="px-3 py-2 font-medium">Share</th>
                        <th className="hidden px-3 py-2 font-medium sm:table-cell">Via</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.owners.map((o) => (
                        <tr key={o.name} className="border-t align-top">
                          <td className="px-3 py-2">
                            <p className="font-medium text-brand-800">{o.name}</p>
                            {o.remark && <p className="text-xs text-action">{o.remark}</p>}
                          </td>
                          <td className="num px-3 py-2">{o.share}</td>
                          <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{o.viaMutation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
                <Fact label={t("report.classification")} icon={Building2}>
                  <Badge variant={record.landClass === "AGRICULTURAL" ? "action" : "clear"}>{CLASS_LABEL[record.landClass]}</Badge>
                  {record.naOrderRef && <p className="mt-1 text-xs text-muted-foreground">Order: {record.naOrderRef}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">Planning zone: {record.planningZone.replace("_", " ").toLowerCase()}</p>
                </Fact>
                <Fact label={t("report.tenure")} icon={ShieldCheck}>
                  <p className="text-sm font-medium text-brand-800">{TENURE_LABEL[record.tenure]}</p>
                  {record.stateCode === "KA" && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      <Term id="khata">Khata</Term>: {record.khataType === "NONE" ? "Not in municipal register (RTC land)" : record.khataType.replace("_", "-")}
                    </p>
                  )}
                </Fact>
                <Fact label={t("report.zone")} icon={MapPin}>
                  <p className="text-sm font-medium text-brand-800">{L(context.zone?.name)}</p>
                </Fact>
                <Fact label={t("report.circleValue")} icon={Landmark}>
                  <p className="num text-sm font-semibold text-brand-800">{formatINRCompact(context.circleValue)}</p>
                  <p className="text-xs text-muted-foreground">
                    <Term id="ready-reckoner">{L(context.terminology.circleRate)}</Term> @ {formatINR(record.circleRatePerSqm)}/sq.m
                  </p>
                </Fact>
              </dl>

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Ruler className="size-3.5" /> {t("report.area")}
                </p>
                <AreaConverter areaSqm={record.areaSqm} stateCode={record.stateCode} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-5" /> {t("report.eligibility.title")}
              </CardTitle>
              <CardDescription>{t("report.eligibility.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <EligibilityChecker recordId={record.id} rulePackVersion={`${record.stateCode} v${context.rulePackVersion}`} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("report.propertyFindings")}</CardTitle>
              <CardDescription>Rules that apply to every buyer of this parcel.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {propertyCheck.findings.map((f) => (
                <FindingCard key={f.ruleId} finding={f} />
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <MapPin className="size-5" /> {t("report.mapMatch")}
                </span>
                <VerdictBadge verdict={record.mapMatch.status === "MATCH" ? "CLEAR" : record.mapMatch.status === "PARTIAL" ? "NEEDS_ACTION" : "RED_FLAG"} short />
              </CardTitle>
              <CardDescription>
                <Term id="bhu-naksha" /> vs. Record of Rights
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
              <ParcelShape polygon={record.polygon} status={record.mapMatch.status} />
              <dl className="w-full space-y-2 text-sm">
                <Row k="Record area" v={`${formatNumber(record.mapMatch.recordAreaSqm, 1)} sq.m`} />
                <Row k="Map area" v={`${formatNumber(record.mapMatch.mapAreaSqm, 1)} sq.m`} />
                <Row k="Variance" v={`${variance > 0 ? "+" : ""}${variance.toFixed(1)}%`} accent={Math.abs(variance) > 2} />
                <p className="pt-1 text-xs leading-relaxed text-muted-foreground">{record.mapMatch.note}</p>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Record history</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="enc">
                <TabsList className="w-full">
                  <TabsTrigger value="enc" className="flex-1">{t("report.encumbrances")} ({record.encumbrances.length})</TabsTrigger>
                  <TabsTrigger value="mut" className="flex-1">{t("report.mutations")}</TabsTrigger>
                  <TabsTrigger value="lit" className="flex-1">{t("report.litigation")} ({record.litigation.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="enc" className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    <Term id="encumbrance-certificate" /> source: {context.terminology.encumbranceSource}
                  </p>
                  {record.encumbrances.length === 0 ? (
                    <Empty />
                  ) : (
                    record.encumbrances.map((e, i) => (
                      <div key={i} className="rounded-md border border-action-ring bg-action-soft p-3 text-sm">
                        <p className="font-semibold text-action">{e.kind.replace("_", " ")} — {e.holder}</p>
                        <p className="text-foreground/80">{e.note}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Since {formatDate(e.since)}{e.amount ? ` · ${formatINR(e.amount)}` : ""}
                        </p>
                      </div>
                    ))
                  )}
                </TabsContent>
                <TabsContent value="mut">
                  <p className="mb-2 text-xs text-muted-foreground">
                    <Term id={mutTerm}>{L(context.terminology.mutation)}</Term>
                  </p>
                  <ol className="relative space-y-3 border-l pl-5">
                    {record.mutations.map((m) => (
                      <li key={m.number} className="relative">
                        <span className="absolute -left-[27px] top-1 flex size-4 items-center justify-center rounded-full bg-card">
                          {m.status === "CERTIFIED" ? <CheckCircle2 className="size-4 text-clear" /> : m.status === "PENDING" ? <Clock className="size-4 text-action" /> : <XCircle className="size-4 text-flag" />}
                        </span>
                        <p className="text-sm font-medium text-brand-800">
                          {m.number} · {m.type}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDate(m.date)} · {m.status.toLowerCase()}</p>
                        <p className="mt-0.5 text-sm text-foreground/80">{m.summary}</p>
                      </li>
                    ))}
                  </ol>
                </TabsContent>
                <TabsContent value="lit" className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    <Term id="ecourts" /> — preliminary search by survey no. and owner names
                  </p>
                  {record.litigation.length === 0 ? (
                    <Empty />
                  ) : (
                    record.litigation.map((l) => (
                      <div key={l.caseNumber} className="rounded-md border border-flag-ring bg-flag-soft p-3 text-sm">
                        <p className="font-semibold text-flag">{l.caseNumber} · {l.forum}</p>
                        <p className="text-foreground/80">{l.summary}</p>
                        <p className="mt-1 text-xs font-medium text-flag">{l.status}</p>
                      </div>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-brand-600 bg-brand-700 text-white">
            <CardContent className="space-y-4 p-6 pt-6">
              <Fingerprint className="size-8 text-brand-200" />
              <p className="text-lg font-semibold">Public records are only the first 10%.</p>
              <p className="text-sm leading-relaxed text-brand-100">
                Unregistered agreements, old mortgages and family claims don&apos;t show on the {L(context.terminology.recordOfRights)}. An empanelled advocate
                searches 30 years of Sub-Registrar records and e-Courts, then signs the title certificate.
              </p>
              <Button variant="secondary" className="w-full" asChild>
                <Link href={`/deal-tracker?record=${record.id}`}>
                  {t("report.orderCta")} — ₹7,999 <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function WsTab({ value, icon: Icon, label, dot }: { value: string; icon: typeof MapPin; label: string; dot?: "flag" | "action" }) {
  return (
    <TabsTrigger value={value} className="relative h-9 shrink-0 rounded-lg px-3 text-[13px] data-[state=active]:font-semibold">
      <Icon /> {label}
      {dot && (
        <span className="relative ml-0.5 flex size-2">
          <span className={cn("absolute inset-0 animate-pulse-ring rounded-full", dot === "flag" ? "bg-flag" : "bg-amber-500")} />
          <span className={cn("relative size-2 rounded-full", dot === "flag" ? "bg-flag" : "bg-amber-500")} />
        </span>
      )}
    </TabsTrigger>
  );
}

function Fact({ label, icon: Icon, children }: { label: string; icon: typeof MapPin; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-alabaster p-3">
      <dt className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-dashed pb-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={accent ? "num font-semibold text-action" : "num font-medium text-brand-800"}>{v}</dd>
    </div>
  );
}

function Empty() {
  const { t } = useI18n();
  return (
    <p className="flex items-center gap-2 rounded-md bg-clear-soft p-3 text-sm text-clear">
      <CheckCircle2 className="size-4" /> {t("report.none")}
    </p>
  );
}
