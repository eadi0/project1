"use client";

import * as React from "react";
import Link from "next/link";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

type Me = { phone: string; role: string } | null;

/** Header login / logout. Stays a plain "Log in" link if the auth API is unavailable (e.g. static demo). */
export function AccountButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const [me, setMe] = React.useState<Me>(null);

  React.useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d: { user: Me }) => alive && setMe(d.user))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!me) {
    return (
      <Button asChild variant="outline" size="icon" className={className} title={t("auth.login")}>
        <Link href="/login" aria-label={t("auth.login")}>
          <LogIn />
        </Link>
      </Button>
    );
  }
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/");
  };
  return (
    <div className={className}>
      <Button variant="ghost" size="icon" onClick={logout} title={`${t("auth.loggedInAs")} ${me.phone} · ${t("auth.logout")}`} aria-label={t("auth.logout")}>
        <LogOut />
      </Button>
    </div>
  );
}
