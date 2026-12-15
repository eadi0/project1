"use client";

import { usePathname } from "next/navigation";

/** Hides its children on full-viewport routes (the map). */
export function FooterGate({ children, hideOn = ["/map"] }: { children: React.ReactNode; hideOn?: string[] }) {
  const pathname = usePathname();
  if (hideOn.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
