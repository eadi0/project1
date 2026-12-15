"use client";

import * as React from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Download, FileText, MinusCircle, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CHECKLIST } from "@/lib/data/checklist";
import { useI18n } from "@/lib/i18n/context";

type Mark = "PASS" | "FAIL" | "NA" | "WARN";

const SAMPLE = {
  certificateNo: "ZC-TC-MH-2026-SAMPLE",
  date: "02 Dec 2026",
  property: {
    schedule: "All that piece and parcel of NA land bearing Gat No. 1123, Hissa No. 2, admeasuring 0.02.79 H.R. (278.71 sq.m / 3,000 sq.ft), situated at Village Wagholi, Taluka Haveli, District Pune, within PMC limits.",
    ulpin: "MH25PN0WGH1123",
    boundaries: "East: Gat 1123/3 · West: 9 m road · North: Gat 1122 · South: Gat 1123/1",
  },
  owner: "Suresh R. Pawar (sole owner)",
  chain: [
    { year: "1994", doc: "Ferfar 6120 (Varas)", from: "Late D. Kale", to: "Kale brothers (3)", status: "PASS" as Mark },
    { year: "2009", doc: "Partition Deed 4410/2009, Haveli-3", from: "Kale brothers", to: "V. D. Kale", status: "PASS" as Mark },
    { year: "2014", doc: "NA Order NA/SR/Haveli/412/2014", from: "Collector, Pune", to: "V. D. Kale", status: "PASS" as Mark },
    { year: "2016", doc: "Sale Deed 2271/2016, Haveli-3", from: "V. D. Kale", to: "S. R. Pawar", status: "PASS" as Mark },
  ],
  checks: {
    "owner-id-match": "PASS",
    "all-heirs-consent": "PASS",
    "chain-30y": "PASS",
    "nil-ec": "PASS",
    "mutation-certified": "PASS",
    "land-use-conversion": "PASS",
    "tenure-restrictions": "PASS",
    "layout-approval": "WARN",
    "rera-check": "NA",
    "ecourts-civil": "PASS",
    "revenue-court": "PASS",
    "acquisition-reservation": "PASS",
  } as Record<string, Mark>,
  notes: {
    "layout-approval": "Layout sanctioned in 2014; obtain updated zoning certificate (DP 2017) before building plan.",
  } as Record<string, string>,
  redFlags: [
    { flag: "Unregistered agreement / GPA in chain", found: false },
    { flag: "Pending heirship or partition mutation", found: false },
    { flag: "Bank charge / court attachment", found: false },
    { flag: "Tukde Bandi / Class-II / granted land", found: false },
    { flag: "Pending civil or revenue litigation", found: false },
    { flag: "Acquisition / DP road reservation", found: false },
  ],
  opinion:
    "On the basis of the documents examined and searches conducted for the period 1996–2026 at the office of the Sub-Registrar Haveli and on e-Courts / RCMS, I am of the opinion that the title of Shri Suresh Ramchandra Pawar to the scheduled property is clear and marketable and free from encumbrances, subject to the observation at item 8.",
};

function MarkIcon({ m }: { m: Mark }) {
  if (m === "PASS") return <CheckCircle2 className="size-4 text-clear" aria-label="Pass" />;
  if (m === "FAIL") return <AlertOctagon className="size-4 text-flag" aria-label="Fail" />;
  if (m === "WARN") return <AlertTriangle className="size-4 text-action" aria-label="Observation" />;
  return <MinusCircle className="size-4 text-muted-foreground" aria-label="Not applicable" />;
}

/** "Download Sample Lawyer-Signed Title Report" — structured 30-year chain + red-flag checklist. */
export function SampleReportModal({ trigger }: { trigger?: React.ReactNode } = {}) {
  const { t, L } = useI18n();

  const print = () => {
    document.body.classList.add("printing-report");
    const done = () => {
      document.body.classList.remove("printing-report");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zameencheck-sample-title-report.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <FileText /> {t("tracker.sample")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl p-0" data-print-dialog>
        <div id="print-area" className="p-6 sm:p-8">
          <DialogHeader className="border-b pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-500">Sample · Report on Title (30 years)</p>
            <DialogTitle className="font-display text-2xl">Gat No. 1123/2, Village Wagholi, Taluka Haveli, Pune</DialogTitle>
            <DialogDescription>
              {SAMPLE.certificateNo} · {SAMPLE.date} · ULPIN {SAMPLE.property.ulpin} · Prepared for the buyer only
            </DialogDescription>
          </DialogHeader>

          <section className="mt-5 space-y-2 text-sm">
            <h3 className="font-semibold text-brand-700">1. Schedule of property</h3>
            <p className="leading-relaxed text-foreground/80">{SAMPLE.property.schedule}</p>
            <p className="text-xs text-muted-foreground">Boundaries — {SAMPLE.property.boundaries}</p>
            <p className="text-xs text-muted-foreground">Present owner — {SAMPLE.owner}</p>
          </section>

          <section className="mt-6">
            <h3 className="text-sm font-semibold text-brand-700">2. 30-year chain of title</h3>
            <div className="mt-2 overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[540px] text-sm">
                <thead className="bg-secondary/70 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Year</th>
                    <th className="px-3 py-2">Instrument</th>
                    <th className="px-3 py-2">From → To</th>
                    <th className="px-3 py-2">Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE.chain.map((c) => (
                    <tr key={c.year} className="border-t">
                      <td className="num px-3 py-2 font-medium">{c.year}</td>
                      <td className="px-3 py-2">{c.doc}</td>
                      <td className="px-3 py-2 text-muted-foreground">{c.from} → {c.to}</td>
                      <td className="px-3 py-2"><MarkIcon m={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-brand-700">3. 12-point verification</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {CHECKLIST.map((c, i) => (
                  <li key={c.id} className="flex items-start gap-2">
                    <MarkIcon m={SAMPLE.checks[c.id]} />
                    <span>
                      <span className="text-muted-foreground">{i + 1}.</span> {L(c.label)}
                      {SAMPLE.notes[c.id] && <span className="block text-xs text-action">{SAMPLE.notes[c.id]}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-brand-700">4. Red-flag checklist</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {SAMPLE.redFlags.map((r) => (
                  <li key={r.flag} className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5">
                    <span>{r.flag}</span>
                    <span className={r.found ? "text-xs font-semibold text-flag" : "text-xs font-semibold text-clear"}>{r.found ? "FOUND" : "NOT FOUND"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-6 rounded-lg border-2 border-brand-700 bg-[#FFFDF7] p-4">
            <h3 className="text-sm font-semibold text-brand-700">5. Opinion</h3>
            <p className="mt-2 font-display leading-relaxed text-brand-900">{SAMPLE.opinion}</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-brand-700">Adv. Meera S. Kulkarni</p>
                <p className="text-muted-foreground">Enrolment MAH/2143/2009 · Bar Council of Maharashtra & Goa</p>
                <p className="text-muted-foreground">Empanelled Advocate — opinion issued in her own professional capacity</p>
              </div>
              <p className="font-mono text-[10px] text-brand-500">eSign · SHA-256 a3f9…c21e (sample)</p>
            </div>
          </section>

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Sample with fictitious data. A real report includes certified copies of each instrument, search receipts and the advocate&apos;s Aadhaar-based eSign.
            ZameenCheck is a technology platform and does not render legal services.
          </p>
        </div>
        {process.env.NEXT_PUBLIC_ZC_STATIC !== "1" && (
          <div className="no-print sticky bottom-0 flex flex-wrap justify-end gap-2 border-t bg-card px-6 py-3">
            <Button variant="outline" onClick={downloadJson}>
              <Download /> JSON
            </Button>
            <Button onClick={print}>
              <Printer /> Print / Save as PDF
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
