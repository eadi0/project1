"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Calculator, ClipboardCheck, Map as MapIcon, Menu, Search, ShieldCheck, Scale, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo";
import { LanguageToggle } from "./language-toggle";
import { AccountButton } from "./account-button";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

const NAV: { href: string; key: DictKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: "/", key: "nav.home", icon: Search },
  { href: "/map", key: "nav.map", icon: MapIcon },
  { href: "/report/quick", key: "nav.quick", icon: ShieldCheck },
  { href: "/calculator", key: "nav.calculator", icon: Calculator },
  { href: "/deal-tracker", key: "nav.tracker", icon: ClipboardCheck },
  { href: "/partner-portal", key: "nav.partner", icon: Scale },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { openTerm } = useGlossary();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => setMobileOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="container flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="ZameenCheck home">
          <LogoMark />
          <span className="leading-none">
            <span className="block text-lg font-bold tracking-tight text-brand-700">ZameenCheck</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-brand-400">{t("brand.tagline")}</span>
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 xl:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "relative whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive(n.href) ? "text-brand-700" : "text-muted-foreground hover:text-brand-700",
              )}
            >
              {t(n.key)}
              {isActive(n.href) && (
                <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand-700" />
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => openTerm()} className="hidden sm:inline-flex" title={t("nav.glossary")} aria-label={t("nav.glossary")}>
            <BookOpenText /> <span className="hidden 2xl:inline">{t("nav.glossary")}</span>
          </Button>
          <LanguageToggle className="hidden sm:flex" />
          <AccountButton className="hidden sm:inline-flex" />
          <Button variant="outline" size="icon" className="xl:hidden" onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={mobileOpen}>
            {mobileOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t bg-card xl:hidden"
          >
            <nav className="container grid gap-1 py-3" aria-label="Mobile">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium",
                    isActive(n.href) ? "bg-secondary text-brand-700" : "text-muted-foreground",
                  )}
                >
                  <n.icon className="size-4" /> {t(n.key)}
                </Link>
              ))}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <LanguageToggle />
                <Button variant="ghost" size="sm" onClick={() => openTerm()}>
                  <BookOpenText /> {t("nav.glossary")}
                </Button>
                <AccountButton className="sm:hidden" />
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
