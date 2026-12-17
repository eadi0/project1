import * as React from "react";
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import { installApiShim } from "./api-shim";
import { bundledLocationSource } from "./location-source";
import { setLocationSource } from "@/lib/locations/client";
import { setBoundarySource } from "@/lib/geo/boundaries";
import { bundledBoundarySource } from "./boundary-source";
import { useRoute } from "./router";
import { RoutePage } from "./pages";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/layout/site-header";
import { ActivePlotBar } from "@/components/layout/active-plot-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { FooterGate } from "@/components/layout/footer-gate";

installApiShim();
setLocationSource(bundledLocationSource);
setBoundarySource(bundledBoundarySource);

function App() {
  const route = useRoute();
  const key = `${route.path}|${route.param ?? ""}`;
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
  return (
    <Providers>
      <FooterGate hideOn={["/m"]}>
        <SiteHeader />
        <ActivePlotBar />
      </FooterGate>
      <main id="main">
        <RoutePage key={key} route={route} />
      </main>
      <FooterGate hideOn={["/map", "/m"]}>
        <SiteFooter />
      </FooterGate>
    </Providers>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
