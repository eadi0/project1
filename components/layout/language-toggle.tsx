"use client";

import { Languages } from "lucide-react";
import { LANGS, useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang } = useI18n();
  return (
    <div role="radiogroup" aria-label="Language" className={cn("flex items-center gap-0.5 rounded-lg border bg-card p-0.5 shadow-sm", className)}>
      <Languages className="ml-1.5 mr-0.5 size-4 text-brand-500" aria-hidden />
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={lang === l.code}
          onClick={() => setLang(l.code)}
          className={cn(
            "rounded-md px-2 py-1 text-xs font-medium transition-colors",
            lang === l.code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-brand-700",
          )}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
