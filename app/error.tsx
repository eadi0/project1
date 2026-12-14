"use client";

import { AlertOctagon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container flex max-w-xl flex-col items-center py-24 text-center">
      <AlertOctagon className="size-12 text-flag" />
      <h1 className="mt-4 font-display text-2xl font-semibold text-brand-700">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error.digest ? `Reference: ${error.digest}` : "Please try again."}</p>
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </div>
  );
}
