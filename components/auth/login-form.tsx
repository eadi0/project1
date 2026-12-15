"use client";

import * as React from "react";
import { Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api/client";
import { useI18n } from "@/lib/i18n/context";

/** Two-step phone OTP login: number → 6-digit code. */
export function LoginForm({ next }: { next: string }) {
  const { t } = useI18n();
  const [step, setStep] = React.useState<"phone" | "code">("phone");
  const [phone, setPhone] = React.useState("");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [demo, setDemo] = React.useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ demo: boolean }>("/api/auth/otp/send", { body: { phone } });
      setDemo(r.demo);
      setStep("code");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/otp/verify", { body: { phone, code } });
      window.location.assign(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="size-5" /> {t("auth.title")}
        </CardTitle>
        <CardDescription>{t("auth.sub")}</CardDescription>
      </CardHeader>
      <CardContent>
        {step === "phone" ? (
          <form onSubmit={send} className="space-y-3">
            <Label htmlFor="phone">{t("auth.phone")}</Label>
            <div className="flex items-center gap-2">
              <span className="rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground">+91</span>
              <Input id="phone" inputMode="numeric" autoComplete="tel-national" maxLength={14} placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} {t("auth.sendOtp")}
            </Button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("auth.sentTo")} <span className="font-medium text-foreground">+91 {phone.replace(/\D/g, "").slice(-10)}</span>
            </p>
            {demo && <p className="rounded-md bg-action-soft p-2 text-xs text-action">Demo mode: SMS is not set up yet, so the code is printed in the server log.</p>}
            <Label htmlFor="code">{t("auth.code")}</Label>
            <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required autoFocus />
            <Button type="submit" className="w-full" disabled={busy || code.length < 4}>
              {busy && <Loader2 className="animate-spin" />} {t("auth.verify")}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("phone")}>
              {t("auth.changeNumber")}
            </Button>
          </form>
        )}
        {error && <p className="mt-3 text-sm text-flag">{error}</p>}
      </CardContent>
    </Card>
  );
}
