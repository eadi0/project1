"use client";

import * as React from "react";
import { ArrowLeftRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Term } from "@/components/glossary/term";
import { AREA_UNITS, convertArea, toAcreGuntha, toHectareAre, type AreaUnit } from "@/lib/units";
import { formatNumber, cn } from "@/lib/utils";

const DISPLAY_UNITS: AreaUnit[] = ["sqft", "acre", "guntha", "hectare"];

/** Instant area converter: Sq. Ft. / Acres / Guntha / Hectares (+ native 7/12 or RTC notation). */
export function AreaConverter({ areaSqm, stateCode }: { areaSqm: number; stateCode: string }) {
  const [unit, setUnit] = React.useState<AreaUnit>("sqft");
  const [value, setValue] = React.useState(() => convertArea(areaSqm, "sqm", "sqft").toFixed(2));
  const [highlight, setHighlight] = React.useState<AreaUnit>("sqft");

  React.useEffect(() => {
    setValue(convertArea(areaSqm, "sqm", unit).toFixed(unit === "sqft" || unit === "sqm" ? 2 : 4));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaSqm]);

  const n = Number(value);
  const sqm = Number.isFinite(n) && n >= 0 ? convertArea(n, unit, "sqm") : 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {DISPLAY_UNITS.map((u) => {
          const v = convertArea(sqm, "sqm", u);
          return (
            <div
              key={u}
              className={cn(
                "relative rounded-lg border bg-card p-3 text-left transition hover:border-brand-300",
                highlight === u && "border-brand-500 bg-brand-50 ring-1 ring-brand-500",
              )}
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {u === "guntha" ? (
                  <Term id="guntha" className="relative z-10">
                    {AREA_UNITS[u].label}
                  </Term>
                ) : (
                  AREA_UNITS[u].label
                )}
              </p>
              {/* The stretched button makes the whole tile clickable without nesting the glossary button inside it. */}
              <button
                type="button"
                onClick={() => {
                  setUnit(u);
                  setValue(v.toFixed(u === "sqft" ? 2 : 4));
                  setHighlight(u);
                }}
                aria-label={`Convert from ${AREA_UNITS[u].label}`}
                className="num mt-1 block text-lg font-semibold text-brand-700 after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {formatNumber(v, u === "sqft" ? 0 : 3)}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary/60 p-2">
        <ArrowLeftRight className="ml-1 size-4 text-brand-500" />
        <Input
          type="number"
          min={0}
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="num h-9 w-36 bg-card"
          aria-label="Area value"
        />
        <NativeSelect
          value={unit}
          onChange={(e) => {
            const nu = e.target.value as AreaUnit;
            setValue(convertArea(sqm, "sqm", nu).toFixed(nu === "sqft" || nu === "sqm" ? 2 : 4));
            setUnit(nu);
            setHighlight(nu);
          }}
          className="h-9 w-36 bg-card"
          aria-label="Unit"
        >
          {(Object.keys(AREA_UNITS) as AreaUnit[]).map((u) => (
            <option key={u} value={u}>
              {AREA_UNITS[u].label}
            </option>
          ))}
        </NativeSelect>
        <span className="ml-auto pr-2 text-xs text-muted-foreground">
          On record: <span className="font-mono font-medium text-brand-700">{stateCode === "KA" ? toAcreGuntha(areaSqm) : `${toHectareAre(areaSqm)} H.R.`}</span>
        </span>
      </div>
    </div>
  );
}
