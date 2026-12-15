"use client";

import * as React from "react";
import { BookOpenText, Search, Lightbulb } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GLOSSARY } from "@/lib/data/glossary";
import { useI18n } from "@/lib/i18n/context";
import { useSelectedParcel } from "@/lib/parcel/context";
import { useStateRules } from "@/lib/state-rules/client";
import { TERM_KEYS } from "@/lib/state-rules/types";
import { STATE_ABBR } from "@/lib/geo/boundaries";
import { cn } from "@/lib/utils";

interface GlossaryCtx {
  openTerm: (id?: string) => void;
}
const Ctx = React.createContext<GlossaryCtx | null>(null);

export function useGlossary() {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("useGlossary must be used inside <GlossaryProvider>");
  return c;
}

export function GlossaryProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [focusId, setFocusId] = React.useState<string | undefined>();
  const openTerm = React.useCallback((id?: string) => {
    setFocusId(id);
    setOpen(true);
  }, []);
  const value = React.useMemo(() => ({ openTerm }), [openTerm]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <GlossaryDrawer open={open} onOpenChange={setOpen} focusId={focusId} />
    </Ctx.Provider>
  );
}

/** Right-side drawer explaining Indian land jargon in plain language (EN / MR / HI). */
function GlossaryDrawer({ open, onOpenChange, focusId }: { open: boolean; onOpenChange: (o: boolean) => void; focusId?: string }) {
  const { L, t } = useI18n();
  const [query, setQuery] = React.useState("");
  const [expanded, setExpanded] = React.useState<string | undefined>(focusId);
  const listRef = React.useRef<HTMLDivElement>(null);
  // State-aware: the active plot's state puts its own revenue vocabulary first.
  const { parcel } = useSelectedParcel();
  const { rules } = useStateRules(parcel?.stateCode ?? null);
  const abbr = parcel ? STATE_ABBR[parcel.stateCode] : undefined;
  const localIds = React.useMemo(() => {
    const ids = new Set<string>();
    if (rules) for (const k of TERM_KEYS) if (rules.localTerminology[k].glossaryId) ids.add(rules.localTerminology[k].glossaryId!);
    if (abbr) for (const g of GLOSSARY) if (g.states.some((x) => x.replace("&", "") === abbr)) ids.add(g.id);
    return ids;
  }, [rules, abbr]);
  const [scope, setScope] = React.useState<"state" | "all">("all");

  React.useEffect(() => {
    if (!open) return;
    setExpanded(focusId);
    setQuery("");
    setScope(focusId || localIds.size === 0 ? "all" : "state");
    if (focusId) {
      const timer = window.setTimeout(() => {
        listRef.current?.querySelector(`[data-term="${focusId}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
      }, 250);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, focusId]);

  const q = query.trim().toLowerCase();
  const matches = GLOSSARY.filter((g) =>
    !q ? true : [g.term.en, g.term.mr, g.term.hi, g.aka, g.short.en, g.short.mr, g.short.hi].some((s) => s?.toLowerCase().includes(q)),
  );
  const scoped = scope === "state" && !q ? matches.filter((g) => localIds.has(g.id) || g.states.includes("ALL")) : matches;
  // Local terms first, then pan-India ones, then the rest.
  const rank = (id: string, states: string[]) => (localIds.has(id) ? 0 : states.includes("ALL") ? 1 : 2);
  const items = [...scoped].sort((a, b) => rank(a.id, a.states) - rank(b.id, b.states));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 p-0">
        <div className="border-b bg-brand-700 px-6 pb-5 pt-6 text-white">
          <div className="flex items-center gap-2 text-brand-100">
            <BookOpenText className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">{t("nav.glossary")}</span>
          </div>
          <SheetTitle className="mt-2 text-xl text-white">{t("gl.title")}</SheetTitle>
          <SheetDescription className="mt-1 text-brand-100">{t("gl.sub")}</SheetDescription>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("gl.search")}
              className="border-transparent pl-9 text-foreground"
              aria-label={t("gl.searchAria")}
            />
          </div>
          {parcel && localIds.size > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t("gl.scope")}>
              {(["state", "all"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={scope === k}
                  onClick={() => setScope(k)}
                  className={cn("rounded-full px-3 py-1 text-xs font-semibold transition", scope === k ? "bg-white text-brand-800" : "bg-brand-600/60 text-brand-50 hover:bg-brand-600")}
                >
                  {k === "state" ? t("gl.forState").replace("{state}", parcel.stateName) : t("gl.all")}
                </button>
              ))}
            </div>
          )}
        </div>
        <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-4">
          {items.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">{t("gl.none")}</p>}
          {items.map((g) => {
            const isOpen = expanded === g.id;
            return (
              <div
                key={g.id}
                data-term={g.id}
                className={cn("rounded-lg border bg-card transition-colors", isOpen && "border-brand-300 bg-brand-50/60")}
              >
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-3 p-4 text-left"
                  onClick={() => setExpanded(isOpen ? undefined : g.id)}
                  aria-expanded={isOpen}
                >
                  <div>
                    <p className="font-semibold text-brand-700">{L(g.term)}</p>
                    {g.aka && <p className="text-xs text-muted-foreground">{g.aka}</p>}
                    <p className="mt-1 text-sm text-foreground/80">{L(g.short)}</p>
                  </div>
                  <div className="flex max-w-[6.5rem] shrink-0 flex-wrap justify-end gap-1">
                    {localIds.has(g.id) && parcel && (
                      <Badge variant="clear" className="text-[10px]">{t("gl.usedIn").replace("{state}", abbr ?? parcel.stateName)}</Badge>
                    )}
                    {g.states.slice(0, 3).map((s) => (
                      <Badge key={s} variant="secondary" className="text-[10px]">
                        {s === "ALL" ? t("gl.allIndia") : s}
                      </Badge>
                    ))}
                    {g.states.length > 3 && <Badge variant="secondary" className="text-[10px]">+{g.states.length - 3}</Badge>}
                  </div>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-3 px-4 pb-4 text-sm leading-relaxed text-foreground/80">
                        <p>{L(g.detail)}</p>
                        {g.buyerTip && (
                          <p className="flex gap-2 rounded-md bg-action-soft p-3 text-action">
                            <Lightbulb className="mt-0.5 size-4 shrink-0" />
                            <span>{L(g.buyerTip)}</span>
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
