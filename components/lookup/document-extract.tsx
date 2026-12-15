"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, FileScan, FileUp, Loader2, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { useSelectedParcel, parcelFromRecord } from "@/lib/parcel/context";
import { useStateTerminology } from "@/lib/state-rules/client";
import { extractFrom, pickSampleRecord, type DocKind, type Extraction } from "@/lib/lookup/doc-extract";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.jpg,.jpeg,.png";

/** Upload a 7/12, RTC/Pahani or Index II and get a (clearly labelled) mock OCR extraction + red flags. */
export function DocumentExtract({ dock }: { dock: boolean }) {
  const { t, L } = useI18n();
  const { parcel, setParcel } = useSelectedParcel();
  const terms = useStateTerminology(parcel?.stateCode ?? null);
  const [kind, setKind] = React.useState<DocKind>("ROR");
  const [file, setFile] = React.useState<{ name: string; size: number } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Extraction | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [drag, setDrag] = React.useState(false);

  const run = (f: { name: string; size: number }) => {
    setFile(f);
    setError(null);
    setResult(null);
    setBusy(true);
    window.setTimeout(() => {
      const record = pickSampleRecord(kind, { activeRecordId: parcel?.recordId, stateCode: parcel?.stateCode });
      setResult(extractFrom(record, kind));
      setBusy(false);
    }, 1100);
  };

  const accept = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return setError(t("doc.errType"));
    if (f.size > MAX_BYTES) return setError(t("doc.errSize"));
    run({ name: f.name, size: f.size });
  };

  const kinds: { k: DocKind; label: string }[] = [
    { k: "ROR", label: terms.isLocal ? terms.recordOfRights.short : t("doc.kind.ROR") },
    { k: "INDEX_II", label: t("doc.kind.INDEX_II") },
    { k: "EC", label: t("doc.kind.EC") },
  ];
  const blocks = result?.flags.filter((f) => f.severity === "BLOCK").length ?? 0;

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={t("doc.kindLabel")} className="flex flex-wrap gap-1.5">
        {kinds.map((k) => (
          <button
            key={k.k}
            type="button"
            role="radio"
            aria-checked={kind === k.k}
            onClick={() => {
              setKind(k.k);
              setResult(null);
            }}
            className={cn("rounded-full border px-3 py-1 text-xs font-semibold transition", kind === k.k ? "border-brand-800 bg-brand-800 text-white" : "border-slate-200 bg-white text-brand-800 hover:border-brand-400")}
          >
            {k.label}
          </button>
        ))}
      </div>

      {!result && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            accept(e.dataTransfer.files?.[0]);
          }}
          className={cn("rounded-xl border-2 border-dashed p-4 text-center transition", drag ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-white/70")}
        >
          {busy ? (
            <p className="flex items-center justify-center gap-2 py-3 text-sm text-brand-800">
              <Loader2 className="size-4 animate-spin" /> {t("doc.reading").replace("{file}", file?.name ?? "")}
            </p>
          ) : (
            <>
              <FileUp className="mx-auto size-7 text-brand-400" />
              <p className="mt-1.5 text-sm font-medium text-brand-900">{t("doc.drop")}</p>
              <p className="text-xs text-muted-foreground">{t("doc.formats")}</p>
              <div className={cn("mt-3 flex justify-center gap-2", dock ? "flex-col" : "flex-col sm:flex-row")}>
                <Button type="button" size="sm" onClick={() => inputRef.current?.click()}>
                  <FileScan /> {t("doc.choose")}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => run({ name: `sample-${kind.toLowerCase()}.pdf`, size: 0 })}>
                  <Sparkles /> {t("doc.useSample")}
                </Button>
              </div>
              <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => accept(e.target.files?.[0])} aria-label={t("doc.choose")} />
            </>
          )}
        </div>
      )}
      {error && <p className="rounded-md bg-flag-soft px-3 py-2 text-sm text-flag" role="alert">{error}</p>}

      {result && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-xl border bg-white p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-brand-900">{file?.name}</p>
              <p className="text-xs text-muted-foreground">{t("doc.confidence").replace("{pct}", String(Math.round(result.confidence * 100)))}</p>
            </div>
            <button type="button" onClick={() => setResult(null)} className="rounded p-1 text-muted-foreground hover:bg-slate-100" aria-label={t("loc.clear")}>
              <X className="size-4" />
            </button>
          </div>
          <p className="flex gap-1.5 rounded-md bg-action-soft px-2.5 py-1.5 text-[11px] leading-snug text-action">
            <Sparkles className="mt-px size-3 shrink-0" /> {t("doc.mockNote")}
          </p>
          <dl className="grid grid-cols-[minmax(0,8rem)_1fr] gap-x-3 gap-y-1 text-[13px]">
            {result.fields.map((f, i) => (
              <React.Fragment key={i}>
                <dt className="text-xs text-muted-foreground">{L(f.label)}</dt>
                <dd className="min-w-0 break-words font-medium text-slate-800">{f.value}</dd>
              </React.Fragment>
            ))}
          </dl>
          <div>
            <p className={cn("flex items-center gap-1.5 text-sm font-semibold", result.flags.length ? (blocks ? "text-flag" : "text-action") : "text-clear")}>
              {result.flags.length ? <AlertOctagon className="size-4" /> : <ShieldCheck className="size-4" />}
              {result.flags.length ? t("doc.flags").replace("{n}", String(result.flags.length)) : t("doc.noFlags")}
            </p>
            <ul className="mt-1.5 space-y-1">
              {result.flags.map((f, i) => (
                <li key={i} className="flex gap-1.5 text-[13px] leading-snug">
                  {f.severity === "BLOCK" ? <AlertOctagon className="mt-0.5 size-3.5 shrink-0 text-flag" /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-action" />}
                  <span>{L(f.text)}</span>
                </li>
              ))}
              {!result.flags.length && (
                <li className="flex gap-1.5 text-[13px]">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-clear" /> {t("doc.noFlagsBody")}
                </li>
              )}
            </ul>
          </div>
          <Button asChild className="w-full" onClick={() => setParcel(parcelFromRecord(result.record, "upload"))}>
            <Link href={`/report/quick?id=${result.record.id}`}>
              {t("doc.openReport")} <ArrowRight />
            </Link>
          </Button>
        </motion.div>
      )}
      <p className="text-[11px] text-muted-foreground">{t(`doc.privacy` as DictKey)}</p>
    </div>
  );
}
