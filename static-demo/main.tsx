import * as React from "react";
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import { installApiShim } from "./api-shim";
import { useRoute } from "./router";
import { RoutePage } from "./pages";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FooterGate } from "@/components/layout/footer-gate";

installApiShim();

function App() {
  const route = useRoute();
  const key = `${route.path}|${route.param ?? ""}`;
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
  return (
    <Providers>
      <SiteHeader />
      <main id="main">
        <RoutePage key={key} route={route} />
      </main>
      <FooterGate>
        <SiteFooter />
      </FooterGate>
    </Providers>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
