"use client";

import Link from "next/link";
import { ArrowRight, FileSearch, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlotIntelCard } from "@/components/intel/plot-intel-card";
import { PreScreener } from "./pre-screener";
import type { PlotCardData } from "@/lib/intel/plot-card";
import { useI18n } from "@/lib/i18n/context";
import { parcelPlace, useSelectedParcel } from "@/lib/parcel/context";

/** /report/quick without a plot: the pre-screener, the active plot's report, then sample plots. */
export function QuickCheckIndex({ missing, cards }: { missing: boolean; cards: PlotCardData[] }) {
  const { t } = useI18n();
  const { parcel } = useSelectedParcel();
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-3xl text-center">
        <FileSearch className="mx-auto size-10 text-brand-300" />
        <h1 className="mt-4 text-3xl font-extrabold text-brand-900 sm:text-4xl">{missing ? t("qc.missing") : t("qc.pageTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t("qc.pageBlurb")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {parcel?.recordId ? (
            <Button asChild>
              <Link href={`/report/quick?id=${parcel.recordId}`}>
                <MapPin /> {t("qc.openActive").replace("{place}", parcelPlace(parcel, "short"))} <ArrowRight />
              </Link>
            </Button>
          ) : null}
          <Button variant={parcel?.recordId ? "outline" : "default"} asChild>
            <Link href="/">
              <Search /> {t("qc.goLookup")}
            </Link>
          </Button>
        </div>
      </div>
      <div className="mt-10">
        <PreScreener />
      </div>
      <h2 className="mt-12 text-xl font-bold text-brand-900">{t("qc.samples")}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => (
          <PlotIntelCard key={c.id} card={c} index={i} />
        ))}
      </div>
    </div>
  );
}
