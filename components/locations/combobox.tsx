"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { rankByQuery } from "@/lib/locations";
import { cn } from "@/lib/utils";

export interface ComboOption {
  value: number;
  label: string;
  /** Secondary text, right-aligned (e.g. "185 villages"). */
  hint?: string;
  /** Second line under the label (e.g. local-script name). */
  sub?: string;
  badge?: string;
  /** Options sharing a group render under one header, in order. */
  group?: string;
}

interface ComboboxProps {
  id: string;
  label: string;
  options: ComboOption[];
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  loading?: boolean;
  placeholder: string;
  emptyText: string;
  /** "Showing {n} of {total}…" — receives the numbers. */
  moreText: (shown: number, total: number) => string;
  clearLabel: string;
  /** Rendered rows are capped so a 1,000-village taluk stays instant. */
  maxRender?: number;
  describedBy?: string;
}

/**
 * Accessible searchable combobox (WAI-ARIA 1.2 "combobox with listbox popup").
 * Typing filters with ranked, diacritic-insensitive matching; rendering is capped
 * (maxRender) so even the largest taluk list stays instant on every keystroke.
 */
export function Combobox({
  id,
  label,
  options,
  value,
  onChange,
  disabled,
  loading,
  placeholder,
  emptyText,
  moreText,
  clearLabel,
  maxRender = 200,
  describedBy,
}: ComboboxProps) {
  const listId = `${id}-list`;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  // Lists are at most ~1,000 names, so ranking is synchronous: Enter always acts on what was typed.
  const deferred = query;

  const selected = React.useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  // Searching flattens groups (best match first); browsing keeps them.
  const matches = React.useMemo(() => {
    const q = deferred.trim();
    if (!q) return options;
    const seen = new Set<number>();
    return rankByQuery(options, q, (o) => `${o.label} ${o.sub ?? ""}`).filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)));
  }, [options, deferred]);
  const shown = matches.slice(0, maxRender);
  // Keep the highlight inside the current list even before the reset effect runs.
  const current = Math.min(active, Math.max(shown.length - 1, 0));
  const searching = deferred.trim() !== "";

  React.useEffect(() => setActive(0), [deferred, options]);

  React.useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (o: ComboOption) => {
    onChange(o.value);
    setQuery("");
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setActive(shown.length - 1);
    } else if (e.key === "Enter") {
      if (open && shown[current]) {
        e.preventDefault();
        choose(shown[current]);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setQuery("");
      }
    } else if (e.key === "Tab" && open && query.trim() && shown[current]) {
      // Typing a unique-enough prefix then tabbing away picks the top match.
      choose(shown[current]);
    }
  };

  let lastGroup: string | undefined;
  const activeId = open && shown[current] ? `${id}-opt-${current}` : undefined;

  return (
    <div className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-describedby={describedBy}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={open ? query : selected?.label ?? ""}
          placeholder={open && selected ? selected.label : placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={(e) => {
            if (!e.currentTarget.parentElement?.parentElement?.contains(e.relatedTarget as Node)) {
              setOpen(false);
              setQuery("");
            }
          }}
          onKeyDown={onKeyDown}
          className={cn(
            "flex h-10 w-full truncate rounded-md border border-input bg-card py-2 pl-3 pr-14 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            selected && !open && "font-medium",
          )}
        />
        <span className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 text-muted-foreground">
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ChevronsUpDown className="size-4" aria-hidden />}
        </span>
        {selected && !disabled && (
          <button
            type="button"
            aria-label={`${clearLabel} ${label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange(null);
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute right-7 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-slate-100 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      {open && !disabled && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-40 mt-1 max-h-72 w-full min-w-[16rem] overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          {loading && options.length === 0 ? (
            <li role="presentation" className="flex items-center gap-2 px-3 py-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden /> …
            </li>
          ) : shown.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-muted-foreground">
              {emptyText}
            </li>
          ) : (
            shown.map((o, i) => {
              const header = !searching && o.group && o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              const isSel = o.value === value;
              return (
                <React.Fragment key={`${o.group ?? ""}${o.value}`}>
                  {header && (
                    <li role="presentation" className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur">
                      {header}
                    </li>
                  )}
                  <li
                    id={`${id}-opt-${i}`}
                    role="option"
                    aria-selected={isSel}
                    data-index={i}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => choose(o)}
                    className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5", i === current && "bg-brand-50 text-brand-900")}
                  >
                    <Check className={cn("size-3.5 shrink-0 text-brand-700", !isSel && "invisible")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{o.label}</span>
                      {o.sub && <span className="block truncate text-xs text-muted-foreground">{o.sub}</span>}
                    </span>
                    {o.badge && <span className="shrink-0 rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-800">{o.badge}</span>}
                    {o.hint && <span className="num shrink-0 text-xs text-muted-foreground">{o.hint}</span>}
                  </li>
                </React.Fragment>
              );
            })
          )}
          {matches.length > shown.length && (
            <li role="presentation" className="border-t border-slate-100 px-3 py-1.5 text-xs text-muted-foreground">
              {moreText(shown.length, matches.length)}
            </li>
          )}
        </ul>
      )}
      <span className="sr-only" aria-live="polite">
        {open && searching ? `${matches.length}` : ""}
      </span>
    </div>
  );
}
