"use client";

import * as React from "react";
import { BadgeCheck, Loader2, ShieldAlert, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VerdictBadge } from "@/components/status/verdict";
import { api } from "@/lib/api/client";
import type { Order, TitleCertificate } from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";

export function CertificateView({ orderId, certificate }: { orderId: string; certificate: TitleCertificate }) {
  const [state, setState] = React.useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const verify = async () => {
    setState("checking");
    try {
      const r = await api<{ order: Order; certificateValid: boolean | null }>(`/api/orders/${orderId}`);
      setState(r.certificateValid ? "valid" : "invalid");
    } catch {
      setState("invalid");
    }
  };
  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-brand-700 bg-[#FFFDF7] p-5">
      <Stamp className="absolute -right-4 -top-4 size-28 rotate-12 text-brand-700/5" aria-hidden />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-500">Title Certificate</p>
          <p className="font-mono text-sm font-semibold text-brand-700">{certificate.certificateNo}</p>
        </div>
        <VerdictBadge verdict={certificate.verdict} />
      </div>
      <p className="mt-3 font-display text-[15px] leading-relaxed text-brand-900">&ldquo;{certificate.opinion}&rdquo;</p>
      <div className="mt-4 grid gap-3 border-t pt-3 text-xs sm:grid-cols-2">
        <div>
          <p className="font-semibold text-brand-700">{certificate.advocate.name}</p>
          <p className="text-muted-foreground">Enrolment {certificate.advocate.enrolmentNo}</p>
          <p className="text-muted-foreground">{certificate.advocate.barCouncil}</p>
          <p className="mt-1 text-muted-foreground">Empanelled Advocate · opinion issued in own name</p>
        </div>
        <div className="sm:text-right">
          <p className="text-muted-foreground">Signed {formatDateTime(certificate.issuedAt)}</p>
          <p className="text-muted-foreground">{certificate.signatureAlgorithm}</p>
          <p className="mt-1 break-all font-mono text-[10px] text-brand-500">{certificate.digest}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={verify} disabled={state === "checking"}>
          {state === "checking" ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Verify signature
        </Button>
        {state === "valid" && <span className="flex items-center gap-1 text-xs font-medium text-clear"><BadgeCheck className="size-4" /> Signature valid — certificate untampered</span>}
        {state === "invalid" && <span className="flex items-center gap-1 text-xs font-medium text-flag"><ShieldAlert className="size-4" /> Signature check failed</span>}
      </div>
    </div>
  );
}
