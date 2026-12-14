import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-brand-800 text-brand-100">
      <div className="container grid gap-8 py-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <LogoMark className="size-7 rounded bg-white p-0.5" />
            <span className="text-lg font-semibold text-white">ZameenCheck</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-brand-200">
            Buyer-side land due diligence for India. We never represent sellers, brokers or developers, and we take no commission on
            any transaction.
          </p>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-brand-300">
            ZameenCheck is a technology platform and is not a law firm. Title opinions are issued by independent advocates enrolled with
            their State Bar Council, in their own name, in line with the Bar Council of India Rules. Rule-pack outputs are informational
            and are not legal advice.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Product</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/">Plot lookup</Link></li>
            <li><Link className="hover:text-white" href="/calculator">Stamp duty calculator</Link></li>
            <li><Link className="hover:text-white" href="/deal-tracker">Deal tracker</Link></li>
            <li><Link className="hover:text-white" href="/partner-portal">For advocates & surveyors</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Privacy (DPDP Act 2023)</p>
          <ul className="mt-3 space-y-2 text-sm text-brand-200">
            <li>Data Protection Officer: dpo@zameencheck.in</li>
            <li>Grievance response within 7 days</li>
            <li>Data stored in India (ap-south-1)</li>
            <li>Consent withdrawal from Deal Tracker</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-brand-700">
        <div className="container flex flex-col gap-2 py-4 text-xs text-brand-300 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ZameenCheck Technologies Pvt. Ltd. · Demo build with fictitious records.</span>
          <span>Rule packs: Maharashtra v2026.2 · Karnataka v2026.2</span>
        </div>
      </div>
    </footer>
  );
}
