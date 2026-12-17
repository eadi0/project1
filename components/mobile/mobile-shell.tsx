"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Calculator, ClipboardCheck, Ellipsis, Home, Landmark, Map as MapIcon, Monitor, Scale, ShieldCheck, Bell } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

/**
 * Mobile app shell (the /m routes): off-white canvas, emerald primary, a compact
 * top bar with the EN / हिं / मरा pill, and a floating pill bottom nav.
 */

export const MOBILE_NAV: { href: string; key: DictKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: "/m", key: "m.nav.home", icon: Home },
  { href: "/m/map", key: "m.nav.map", icon: MapIcon },
  { href: "/m/rules", key: "m.nav.rules", icon: Landmark },
  { href: "/m/tracker", key: "m.nav.tracker", icon: ClipboardCheck },
];

const LANG_PILL: { code: Lang; label: string; name: string }[] = [
  { code: "en", label: "EN", name: "English" },
  { code: "hi", label: "हिं", name: "हिन्दी" },
  { code: "mr", label: "मरा", name: "मराठी" },
];

export function MobileLogo() {
  return (
    <svg viewBox="0 0 34 34" className="size-[34px] shrink-0" aria-hidden>
      <path d="M17 2.5 29 7v9.2c0 7.6-5.1 13.4-12 15.8C10.1 29.6 5 23.8 5 16.2V7z" fill="#0F5132" />
      <path d="m11.5 16.8 3.8 3.8 7.3-7.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LangPill({ className }: { className?: string }) {
  const { lang, setLang } = useI18n();
  return (
    <div role="radiogroup" aria-label="Language" className={cn("flex shrink-0 rounded-full bg-[#E9EEF3] p-[3px]", className)}>
      {LANG_PILL.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={lang === l.code}
          aria-label={l.name}
          onClick={() => setLang(l.code)}
          className={cn(
            "h-8 min-w-9 rounded-full px-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40",
            lang === l.code ? "bg-[#0F5132] text-white" : "text-slate-700 hover:text-[#0F5132]",
          )}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

export function MobileTopBar() {
  const { t } = useI18n();
  return (
    <header className="flex items-center gap-2.5 px-5 pb-2.5 pt-4">
      <Link href="/m" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40" aria-label="ZameenCheck home">
        <MobileLogo />
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-lg font-extrabold leading-tight tracking-tight text-[#0F172A]">ZameenCheck</span>
          <span className="truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#0F5132]">{t("m.tagline")}</span>
        </span>
      </Link>
      <Link
        href="/m/tracker"
        aria-label={t("m.bell")}
        className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-slate-200 bg-white text-[#0F172A] transition hover:border-[#0F5132]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]/40"
      >
        <Bell className="size-5" strokeWidth={1.8} />
      </Link>
      <LangPill />
    </header>
  );
}

const MORE: { href: string; key: DictKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: "/report/quick", key: "nav.quick", icon: ShieldCheck },
  { href: "/calculator", key: "nav.calculator", icon: Calculator },
  { href: "/partner-portal", key: "nav.partner", icon: Scale },
  { href: "/", key: "m.more.web", icon: Monitor },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { openTerm } = useGlossary();
  const [more, setMore] = React.useState(false);
  const item = "flex h-[54px] min-w-14 flex-col items-center justify-center gap-[3px] rounded-full px-1 text-[10.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60";

  return (
    <>
      <nav
        aria-label={t("m.nav.label")}
        className="fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-30 mx-auto flex h-[66px] w-[calc(100%-32px)] max-w-[448px] items-center justify-around rounded-full bg-[#0F172A] px-1.5 shadow-[0_16px_34px_-10px_rgba(15,23,42,0.5)]"
      >
        {MOBILE_NAV.map((n) => {
          const on = n.href === "/m" ? pathname === "/m" : pathname === n.href || pathname.startsWith(`${n.href}/`);
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cn(item, on ? "bg-[#0F5132] text-white" : "text-slate-300 hover:text-white")}>
              <Icon className="size-[21px]" />
              {t(n.key)}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={cn(item, "text-slate-300 hover:text-white")}>
          <Ellipsis className="size-[21px]" />
          {t("m.nav.more")}
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-3xl pb-8">
          <div className="pr-8">
            <SheetTitle className="font-display text-[#0F172A]">{t("m.nav.more")}</SheetTitle>
            <SheetDescription>{t("m.more.sub")}</SheetDescription>
          </div>
          <ul className="grid gap-2">
            {MORE.map((m) => {
              const Icon = m.icon;
              return (
                <li key={m.href}>
                  <Link href={m.href} onClick={() => setMore(false)} className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] hover:border-[#0F5132]/40">
                    <Icon className="size-5 text-[#0F5132]" />
                    {t(m.key)}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => {
                  setMore(false);
                  openTerm();
                }}
                className="flex h-12 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] hover:border-[#0F5132]/40"
              >
                <BookOpenText className="size-5 text-[#0F5132]" />
                {t("nav.glossary")}
              </button>
            </li>
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Page frame: phone-width column on any screen, room for the floating nav. */
export function MobileScreen({ children, nav = true, className }: { children: React.ReactNode; nav?: boolean; className?: string }) {
  return (
    <div className="min-h-dvh bg-[#E2E8F0]/60">
      <div className={cn("relative mx-auto min-h-dvh w-full max-w-[480px] bg-[#F8FAFC] text-[#0F172A] shadow-[0_0_0_1px_rgba(15,23,42,0.04)]", nav && "pb-28", className)}>
        {children}
        {nav && <MobileBottomNav />}
      </div>
    </div>
  );
}
