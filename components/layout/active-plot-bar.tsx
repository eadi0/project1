"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, BookOpenText, ChevronDown, Fingerprint, Map as MapIcon, MapPin, Search, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { useStateTerminology } from "@/lib/state-rules/client";
import { parcelPlace, sameParcel, useSelectedParcel, type ActiveParcel } from "@/lib/parcel/context";
import { setLookupPrefill } from "@/lib/locations/prefill";
import { cn } from "@/lib/utils";

/**
 * Slim strip under the navbar: the plot every tab is working on.
 * Location | Survey / ULPIN | local record type | Switch / Clear.
 * It publishes its height as --plotbar so full-height pages (the map) can subtract it.
 */
export function ActivePlotBar() {
  const { parcel, recent, ready, setParcel, clearParcel } = useSelectedParcel();
  const { t } = useI18n();
  const { openTerm } = useGlossary();
  const pathname = usePathname();
  const router = useRouter();
  const terms = useStateTerminology(parcel?.stateCode ?? null);
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const isHome = pathname === "/";
  const visible = ready && (!!parcel || !isHome);

  React.useEffect(() => {
    document.documentElement.style.setProperty("--plotbar", visible ? "calc(2.5rem + 1px)" : "0px");
  }, [visible]);
  React.useEffect(() => setOpen(false), [pathname, parcel]);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !menuRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!visible) return null;

  const lookupAnother = () => {
    if (parcel) setLookupPrefill({ stateCode: parcel.stateCode, districtCode: parcel.districtCode ?? null, subDistrictCode: parcel.subDistrictCode ?? null, villageCode: parcel.villageCode ?? null });
    router.push("/");
  };

  return (
    <div className="sticky top-16 z-30 border-b border-brand-100 bg-brand-50/90 text-[13px] backdrop-blur" role="region" aria-label={t("plot.bar.aria")}>
      <div className="container flex h-10 min-w-0 items-center gap-2">
        {!parcel ? (
          <p className="flex min-w-0 flex-1 items-center gap-2 text-brand-800/80">
            <MapPin className="size-4 shrink-0 text-brand-500" />
            <span className="truncate">{t("plot.bar.empty")}</span>
            <Link href="/" className="shrink-0 font-semibold text-brand-700 underline underline-offset-2">{t("plot.bar.lookup")}</Link>
            <span className="hidden text-brand-300 sm:inline">·</span>
            <Link href="/map?focus=pin" className="hidden shrink-0 font-semibold text-brand-700 underline underline-offset-2 sm:inline">{t("plot.bar.pick")}</Link>
          </p>
        ) : (
          <>
            <span className="hidden shrink-0 text-[11px] font-semibold uppercase tracking-wider text-brand-500 md:inline">{t("plot.bar.label")}</span>
            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-brand-900" title={parcelPlace(parcel)}>
              <MapPin className="size-4 shrink-0 text-brand-600" />
              <span className="truncate sm:hidden">{parcelPlace(parcel, "short")}</span>
              <span className="hidden truncate sm:inline">{parcelPlace(parcel)}</span>
            </span>
            {(parcel.surveyNumber || parcel.ulpin) && (
              <span className="hidden min-w-0 shrink items-center gap-1.5 border-l border-brand-200 pl-2 text-brand-800 md:flex">
                {parcel.surveyNumber && (
                  <span className="truncate">
                    {terms.parcelNumber.short} <span className="num font-semibold">{parcel.surveyNumber}</span>
                  </span>
                )}
                {parcel.ulpin && (
                  <span className="hidden items-center gap-1 lg:flex" title="ULPIN">
                    <Fingerprint className="size-3.5 text-brand-500" />
                    <span className="num">{parcel.ulpin}</span>
                  </span>
                )}
              </span>
            )}
            <button
              type="button"
              onClick={() => openTerm(terms.recordOfRights.glossaryId)}
              className="hidden shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-white px-2 py-0.5 text-xs font-medium text-brand-700 hover:border-brand-400 lg:inline-flex"
              title={terms.recordOfRights.en}
            >
              <BookOpenText className="size-3.5" /> {terms.recordOfRights.short}
            </button>
            <div className="ml-auto flex shrink-0 items-center gap-1" ref={menuRef}>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-haspopup="menu"
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium text-brand-700 hover:bg-white"
              >
                <ArrowLeftRight className="size-3.5" /> <span className="hidden sm:inline">{t("plot.bar.switch")}</span>
                <ChevronDown className="size-3" />
              </button>
              <button
                type="button"
                onClick={clearParcel}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium text-muted-foreground hover:bg-white hover:text-flag"
                aria-label={t("plot.bar.clear")}
              >
                <X className="size-3.5" /> <span className="hidden sm:inline">{t("plot.bar.clear")}</span>
              </button>
              {open && (
                <div role="menu" className="absolute right-3 top-full z-50 mt-1 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-card text-sm shadow-xl sm:right-[max(1rem,calc((100vw-80rem)/2+1rem))]">
                  {recent.length > 1 && (
                    <div className="border-b p-1.5">
                      <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("plot.bar.recent")}</p>
                      {recent.map((r) => (
                        <RecentItem key={r.updatedAt} p={r} active={sameParcel(r, parcel)} onPick={() => setParcel({ ...r, source: r.source })} />
                      ))}
                    </div>
                  )}
                  <div className="grid p-1.5">
                    <button role="menuitem" type="button" onClick={lookupAnother} className="flex items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-secondary">
                      <Search className="size-4 text-brand-600" /> {t("plot.bar.lookupAnother")}
                    </button>
                    <Link role="menuitem" href="/map?focus=pin" className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-secondary">
                      <MapIcon className="size-4 text-brand-600" /> {t("plot.bar.pick")}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function RecentItem({ p, active, onPick }: { p: ActiveParcel; active: boolean; onPick: () => void }) {
  return (
    <button
      role="menuitemradio"
      aria-checked={active}
      type="button"
      onClick={onPick}
      className={cn("flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-secondary", active && "bg-brand-50")}
    >
      <MapPin className={cn("size-3.5 shrink-0", active ? "text-brand-700" : "text-muted-foreground")} />
      <span className="min-w-0 flex-1 truncate">{parcelPlace(p, "short")}</span>
      {p.surveyNumber && <span className="num shrink-0 text-xs text-muted-foreground">{p.surveyNumber}</span>}
    </button>
  );
}
