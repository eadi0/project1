"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GLOSSARY_BY_ID } from "@/lib/data/glossary";
import { useI18n } from "@/lib/i18n/context";
import { useGlossary } from "./glossary-provider";
import { cn } from "@/lib/utils";

/**
 * Inline jargon helper: hover/focus shows a plain-language tooltip,
 * click opens the full GlossaryDrawer on that term.
 */
export function Term({ id, children, className, icon = false }: { id: string; children?: React.ReactNode; className?: string; icon?: boolean }) {
  const { L } = useI18n();
  const { openTerm } = useGlossary();
  const g = GLOSSARY_BY_ID[id];
  if (!g) return <>{children}</>;
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openTerm(id);
          }}
          className={cn("term-underline inline-flex items-center gap-1 text-left", className)}
          aria-label={`Explain: ${g.term.en}`}
        >
          {children ?? L(g.term)}
          {icon && <HelpCircle className="size-3.5 text-brand-400" aria-hidden />}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <p className="font-semibold">{L(g.term)}</p>
        <p className="mt-1 text-brand-100">{L(g.short)}</p>
        <p className="mt-1.5 text-[10px] uppercase tracking-wider text-brand-200">Click for details</p>
      </TooltipContent>
    </Tooltip>
  );
}
