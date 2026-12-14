"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertOctagon, BadgeCheck, Building2, FileText, Info, UserRound, UserX } from "lucide-react";
import type { FamilyNode, HeirStatus } from "@/lib/types/domain";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { Term } from "@/components/glossary/term";
import { cn } from "@/lib/utils";

const NODE_W = 188;
const NODE_H = 76;
const GAP_X = 20;
const SPOUSE_GAP = 14;
const LEVEL_H = 128;

export const HEIR_STYLE: Record<HeirStatus, { key: DictKey; card: string; dot: string; icon: typeof UserRound }> = {
  ON_RECORD: { key: "family.onRecord", card: "border-emerald-300 bg-emerald-50/70", dot: "bg-emerald-600", icon: BadgeCheck },
  VERIFIED: { key: "family.verified", card: "border-emerald-200 bg-white", dot: "bg-emerald-400", icon: UserRound },
  MISSING_RELEASE: { key: "family.missing", card: "border-flag bg-flag-soft", dot: "bg-flag", icon: UserX },
  DECEASED: { key: "family.deceased", card: "border-slate-200 bg-slate-50 border-dashed", dot: "bg-slate-400", icon: UserRound },
  ENTITY: { key: "family.entity", card: "border-sky-200 bg-sky-50/70", dot: "bg-sky-500", icon: Building2 },
};

interface Placed {
  node: FamilyNode;
  x: number;
  y: number;
}

/** Tidy layout: each person (with spouse) is a unit; parents centre over their children; roots sit side by side. */
function layout(nodes: FamilyNode[]) {
  const spouse = new Map<string, FamilyNode>();
  for (const n of nodes) if (n.spouseOf) spouse.set(n.spouseOf, n);
  const children = new Map<string, FamilyNode[]>();
  for (const n of nodes) if (n.parentId && !n.spouseOf) children.set(n.parentId, [...(children.get(n.parentId) ?? []), n]);
  const roots = nodes.filter((n) => !n.parentId && !n.spouseOf);

  const unitW = (n: FamilyNode) => NODE_W + (spouse.has(n.id) ? NODE_W + SPOUSE_GAP : 0);
  const widthCache = new Map<string, number>();
  const width = (n: FamilyNode): number => {
    if (widthCache.has(n.id)) return widthCache.get(n.id)!;
    const kids = children.get(n.id) ?? [];
    const kw = kids.reduce((s, k) => s + width(k), 0) + Math.max(0, kids.length - 1) * GAP_X;
    const w = Math.max(unitW(n), kw);
    widthCache.set(n.id, w);
    return w;
  };

  const placed: Placed[] = [];
  const links: Array<{ from: Placed; to: Placed }> = [];
  const marriages: Array<{ a: Placed; b: Placed }> = [];
  let maxDepth = 0;

  const place = (n: FamilyNode, left: number, depth: number): Placed => {
    maxDepth = Math.max(maxDepth, depth);
    const w = width(n);
    const uw = unitW(n);
    const ux = left + (w - uw) / 2;
    const me: Placed = { node: n, x: ux, y: depth * LEVEL_H };
    placed.push(me);
    const sp = spouse.get(n.id);
    let anchor = me;
    if (sp) {
      const sP: Placed = { node: sp, x: ux + NODE_W + SPOUSE_GAP, y: me.y };
      placed.push(sP);
      marriages.push({ a: me, b: sP });
      anchor = { node: n, x: ux + (NODE_W + SPOUSE_GAP) / 2, y: me.y };
    }
    const kids = children.get(n.id) ?? [];
    const kw = kids.reduce((s, k) => s + width(k), 0) + Math.max(0, kids.length - 1) * GAP_X;
    let cx = left + (w - kw) / 2;
    for (const k of kids) {
      const child = place(k, cx, depth + 1);
      links.push({ from: anchor, to: child });
      cx += width(k) + GAP_X;
    }
    return me;
  };

  let x = 0;
  for (const r of roots) {
    place(r, x, 0);
    x += width(r) + GAP_X * 3;
  }
  return { placed, links, marriages, w: Math.max(0, x - GAP_X * 3), h: (maxDepth + 1) * LEVEL_H - (LEVEL_H - NODE_H) };
}

export function FamilyTreeGraph({ nodes, stateCode }: { nodes: FamilyNode[]; stateCode: string }) {
  const { t, L } = useI18n();
  const { placed, links, marriages, w, h } = React.useMemo(() => layout(nodes), [nodes]);
  const missing = nodes.filter((n) => n.status === "MISSING_RELEASE");
  const [selected, setSelected] = React.useState<string | null>(missing[0]?.id ?? null);
  const sel = nodes.find((n) => n.id === selected) ?? null;
  const PAD = 16;

  return (
    <div className="space-y-4">
      {missing.length > 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-flag-ring bg-flag-soft p-3.5 text-sm" role="alert">
          <AlertOctagon className="mt-0.5 size-5 shrink-0 text-flag" />
          <p className="text-foreground/85">
            <strong className="text-flag">
              {missing.length} {missing.length > 1 ? "heirs have" : "heir has"} no release deed.
            </strong>{" "}
            Every Class-I heir must sign the sale deed or execute a registered <Term id="hakka-sod-patra">release deed</Term> before you pay the token — otherwise they can
            challenge the sale later.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-clear-ring bg-clear-soft p-3.5 text-sm text-clear">
          <BadgeCheck className="mt-0.5 size-5 shrink-0" /> {t("family.allClear")}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {(Object.keys(HEIR_STYLE) as HeirStatus[]).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full", HEIR_STYLE[k].dot)} /> {t(HEIR_STYLE[k].key)}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-[radial-gradient(circle_at_1px_1px,rgba(15,61,62,0.08)_1px,transparent_0)] [background-size:18px_18px]">
        <div className="relative isolate mx-auto" style={{ width: w + PAD * 2, height: h + PAD * 2 }}>
          <svg className="absolute inset-0" width={w + PAD * 2} height={h + PAD * 2} aria-hidden>
            {links.map((l, i) => {
              const x1 = PAD + l.from.x + NODE_W / 2, y1 = PAD + l.from.y + NODE_H;
              const x2 = PAD + l.to.x + NODE_W / 2, y2 = PAD + l.to.y;
              const my = (y1 + y2) / 2;
              const bad = l.to.node.status === "MISSING_RELEASE";
              return (
                <path
                  key={i}
                  d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`}
                  fill="none"
                  stroke={bad ? "#B91C1C" : "#94A3B8"}
                  strokeWidth={bad ? 2 : 1.5}
                  strokeDasharray={bad ? "6 4" : undefined}
                />
              );
            })}
            {marriages.map((m, i) => (
              <line key={i} x1={PAD + m.a.x + NODE_W} y1={PAD + m.a.y + NODE_H / 2} x2={PAD + m.b.x} y2={PAD + m.b.y + NODE_H / 2} stroke="#94A3B8" strokeWidth={2} />
            ))}
          </svg>
          {placed.map((p, i) => {
            const st = HEIR_STYLE[p.node.status];
            const Icon = st.icon;
            const isSel = selected === p.node.id;
            return (
              <motion.button
                key={p.node.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setSelected(p.node.id)}
                aria-pressed={isSel}
                className={cn(
                  "absolute flex flex-col justify-center rounded-xl border-2 px-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring",
                  st.card,
                  p.node.status === "MISSING_RELEASE" && "motion-safe:animate-pulse-crimson",
                  isSel && "ring-2 ring-brand-700 ring-offset-2",
                )}
                style={{ left: PAD + p.x, top: PAD + p.y, width: NODE_W, height: NODE_H }}
              >
                <span className="flex items-center gap-1.5">
                  <Icon className={cn("size-3.5 shrink-0", p.node.status === "MISSING_RELEASE" ? "text-flag" : p.node.status === "DECEASED" ? "text-slate-400" : "text-emerald-700")} />
                  <span className="truncate text-[13px] font-semibold text-brand-900">{p.node.name}</span>
                </span>
                <span className="mt-0.5 truncate text-[11px] text-slate-500">{L(p.node.relation)}</span>
                <span className="mt-1 flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", st.dot)} />
                  <span className={cn("truncate text-[10px] font-semibold uppercase tracking-wide", p.node.status === "MISSING_RELEASE" ? "text-flag" : "text-slate-500")}>
                    {t(st.key)}
                  </span>
                  {p.node.share && <span className="num ml-auto text-[11px] font-semibold text-brand-700">{p.node.share}</span>}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {sel ? (
          <motion.div
            key={sel.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="grid gap-3 rounded-xl border border-slate-200/80 bg-card p-4 text-sm shadow-sm sm:grid-cols-[1fr_1.4fr]"
          >
            <div>
              <p className="font-display text-base font-bold text-brand-900">{sel.name}</p>
              <p className="text-muted-foreground">
                {L(sel.relation)} · <span className={sel.status === "MISSING_RELEASE" ? "font-semibold text-flag" : "text-brand-700"}>{t(HEIR_STYLE[sel.status].key)}</span>
                {sel.share && (
                  <>
                    {" "}
                    · share <span className="num font-semibold">{sel.share}</span>
                  </>
                )}
              </p>
            </div>
            <div className="space-y-1.5">
              {sel.evidence && (
                <p className="flex items-start gap-2 text-slate-700">
                  <FileText className="mt-0.5 size-4 shrink-0 text-slate-400" /> <span className="num text-[13px]">{sel.evidence}</span>
                </p>
              )}
              {sel.note && (
                <p className="flex items-start gap-2 text-slate-700">
                  <Info className="mt-0.5 size-4 shrink-0 text-slate-400" /> {L(sel.note)}
                </p>
              )}
              {!sel.evidence && !sel.note && <p className="text-muted-foreground">—</p>}
            </div>
          </motion.div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("family.select")}</p>
        )}
      </AnimatePresence>
      <p className="text-xs text-muted-foreground">
        Built from the {stateCode === "KA" ? "Mutation Register" : "Ferfar register"} and title chain; the advocate confirms it against a genealogy affidavit and death
        certificates before signing.
      </p>
    </div>
  );
}
