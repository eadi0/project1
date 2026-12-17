"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";

const PRODUCT: { href: string; key: DictKey }[] = [
  { href: "/", key: "nav.home" },
  { href: "/map", key: "nav.map" },
  { href: "/state-rules", key: "sr.nav" },
  { href: "/report/quick", key: "nav.quick" },
  { href: "/calculator", key: "nav.calculator" },
  { href: "/deal-tracker", key: "nav.tracker" },
  { href: "/partner-portal", key: "nav.partner" },
  { href: "/m", key: "m.app" },
];

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="mt-16 border-t bg-brand-800 text-brand-100">
      <div className="border-b border-brand-700 bg-brand-900/40">
        <p className="container flex items-start gap-2 py-3 text-xs leading-relaxed text-brand-100">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
          <span>
            <strong className="font-semibold text-white">{t("footer.legalTitle")}</strong> {t("footer.legal")}
          </span>
        </p>
      </div>
      <div className="container grid gap-8 py-10 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <LogoMark className="size-7 rounded bg-white p-0.5" />
            <span className="text-lg font-semibold text-white">ZameenCheck</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-brand-200">{t("footer.about")}</p>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-brand-300">{t("footer.notLawFirm")}</p>
        </div>
        <nav aria-label={t("footer.product")}>
          <p className="text-sm font-semibold text-white">{t("footer.product")}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {PRODUCT.map((l) => (
              <li key={l.href}>
                <Link className="hover:text-white" href={l.href}>
                  {t(l.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="text-sm font-semibold text-white">{t("footer.privacy")}</p>
          <ul className="mt-3 space-y-2 text-sm text-brand-200">
            <li>{t("footer.dpo")}: dpo@zameencheck.in</li>
            <li>{t("footer.grievance")}</li>
            <li>{t("footer.stored")}</li>
            <li>{t("footer.withdraw")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-brand-700">
        <div className="container flex flex-col gap-2 py-4 text-xs text-brand-300 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ZameenCheck Technologies Pvt. Ltd. · {t("footer.demo")}</span>
          <span>{t("footer.packs")}</span>
        </div>
      </div>
    </footer>
  );
}
