import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container flex max-w-xl flex-col items-center py-24 text-center">
      <MapPinOff className="size-12 text-brand-300" />
      <h1 className="mt-4 font-display text-3xl font-semibold text-brand-700">This plot of the internet is unsurveyed</h1>
      <p className="mt-2 text-muted-foreground">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Button className="mt-6" asChild>
        <Link href="/">Back to Plot Lookup</Link>
      </Button>
    </div>
  );
}
