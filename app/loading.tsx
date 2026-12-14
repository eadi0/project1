import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="container flex justify-center py-24 text-brand-500">
      <Loader2 className="size-8 animate-spin" aria-label="Loading" />
    </div>
  );
}
