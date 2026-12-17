import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/layout/site-header";
import { ActivePlotBar } from "@/components/layout/active-plot-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { FooterGate } from "@/components/layout/footer-gate";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-deva", display: "swap" });
const display = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ZameenCheck — The Buyer's Shield for Indian land", template: "%s · ZameenCheck" },
  description:
    "Buyer-side land due diligence, state-rule compliance and 30-year advocate-signed title verification across all 36 Indian States & UTs, with full rule packs for Maharashtra and Karnataka.",
  applicationName: "ZameenCheck",
};

export const viewport: Viewport = { themeColor: "#0F3D3E", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${sans.variable} ${deva.variable} ${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">
            Skip to content
          </a>
          {/* The /m mobile app draws its own top bar and bottom nav. */}
          <FooterGate hideOn={["/m"]}>
            <SiteHeader />
            <ActivePlotBar />
          </FooterGate>
          <main id="main">{children}</main>
          <FooterGate hideOn={["/map", "/m"]}>
            <SiteFooter />
          </FooterGate>
        </Providers>
      </body>
    </html>
  );
}
