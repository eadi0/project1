"use client";

import * as React from "react";
import { Copy, Handshake, IndianRupee, Link2, Send, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";
import type { Order } from "@/lib/types/domain";
import { cn, formatDate, formatINR } from "@/lib/utils";

/** Flat referral fee paid by ZameenCheck from its own fee: never a share of the land price. */
export const REFERRAL_FEE = 750;

export const CHANNEL_PARTNERS = [
  { id: "cp-01", name: "Pune NRI Homebuyers' Forum", code: "ZC-NRI-PUNE", type: "Community" },
  { id: "cp-02", name: "Sahyadri CA & Tax Associates", code: "ZC-CA-SAHY", type: "Chartered accountants" },
] as const;

const mask = (name: string) => name.split(/\s+/).map((p) => `${p[0]}.`).join(" ");

/** Channel partner workspace: referral link, referred buyers and their progress. */
export function ChannelWorkspace({ partnerIdx, orders }: { partnerIdx: number; orders: Order[] | null }) {
  const { t } = useI18n();
  const me = CHANNEL_PARTNERS[Math.min(partnerIdx, CHANNEL_PARTNERS.length - 1)];
  // Demo attribution: alternate orders between the two partners.
  const referred = (orders ?? []).filter((_, i) => i % CHANNEL_PARTNERS.length === partnerIdx % CHANNEL_PARTNERS.length);
  const [copied, setCopied] = React.useState(false);
  const [invite, setInvite] = React.useState({ phone: "", sent: false });
  const link = `zameencheck.in/r/${me.code}`;
  const earned = referred.filter((o) => o.certificate).length * REFERRAL_FEE;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={Users} label={t("cp.referred")} value={String(referred.length)} />
        <Stat icon={Handshake} label={t("cp.completed")} value={String(referred.filter((o) => o.certificate).length)} />
        <Stat icon={IndianRupee} label={t("cp.earned")} value={formatINR(earned)} />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><Link2 className="size-4" /> {t("cp.link")}</CardTitle>
          <CardDescription>{t("cp.linkBlurb").replace("{fee}", formatINR(REFERRAL_FEE))}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input readOnly value={link} className="num" aria-label={t("cp.link")} />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(`https://${link}`).catch(() => undefined);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }}
            >
              <Copy /> {copied ? t("cp.copied") : t("cp.copy")}
            </Button>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (/^\+?\d[\d\s-]{8,}$/.test(invite.phone.trim())) setInvite({ phone: "", sent: true });
            }}
          >
            <Input type="tel" inputMode="tel" value={invite.phone} onChange={(e) => setInvite({ phone: e.target.value, sent: false })} placeholder={t("cp.invitePh")} aria-label={t("cp.invitePh")} />
            <Button type="submit"><Send /> {t("cp.invite")}</Button>
          </form>
          {invite.sent && <p className="text-xs text-clear" role="status">{t("cp.inviteSent")}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("cp.buyers")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {referred.length === 0 && <p className="text-sm text-muted-foreground">{t("cp.none")}</p>}
          {referred.map((o) => {
            const done = o.stages.filter((s) => s.status === "DONE").length;
            return (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-brand-800">{o.plotLabel}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("cp.buyer")} {mask(o.buyer.name)} · {formatDate(o.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="num text-xs text-muted-foreground">{done}/6</span>
                  <Badge variant={o.certificate ? "clear" : "action"} className={cn(!o.certificate && "opacity-90")}>{o.certificate ? t("cp.feeDue") : t("cp.inProgress")}</Badge>
                </div>
              </div>
            );
          })}
          <p className="pt-1 text-[11px] leading-snug text-muted-foreground">{t("cp.privacy")}</p>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Icon className="size-3.5" /> {label}</p>
      <p className="num mt-1 text-2xl font-bold text-brand-800">{value}</p>
    </div>
  );
}
