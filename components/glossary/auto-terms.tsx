"use client";

import * as React from "react";
import { Term } from "./term";

/**
 * Jargon auto-linker: wraps the first mention of each known land term in a
 * plain-language <Term> tooltip. Longest aliases first so "7/12 extract"
 * wins over "7/12".
 */
const ALIASES: [string, string][] = [
  ["Encumbrance Certificate", "encumbrance-certificate"],
  ["Record of Rights", "seven-twelve"],
  ["NA conversion", "na-conversion"],
  ["NA order", "na-conversion"],
  ["Satbara", "seven-twelve"],
  ["7/12", "seven-twelve"],
  ["Ferfar", "ferfar"],
  ["Pahani", "rtc"],
  ["RTC", "rtc"],
  ["Akarbandh", "akarbandh"],
  ["Khata", "khata"],
  ["Jamabandi", "jamabandi"],
  ["Khatauni", "khatauni"],
  ["Khatian", "khatian"],
  ["Patta", "patta-chitta"],
  ["Adangal", "adangal"],
  ["Intkal", "intkal"],
  ["Mutation", "mutation"],
  ["mutation", "mutation"],
  ["ULPIN", "ulpin"],
  ["Index II", "index-ii"],
  ["Mojani", "mojani"],
  ["Tukde Bandi", "tukde-bandi"],
  ["PTCL", "ptcl"],
  ["RERA", "rera"],
  ["Ready Reckoner", "ready-reckoner"],
  ["Sub-Registrar", "sro"],
];

const PATTERN = new RegExp(`(${ALIASES.map(([a]) => a.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|")})`, "g");
const ID_OF = new Map(ALIASES);

export function AutoTerms({ text }: { text: string }) {
  const parts = React.useMemo(() => {
    const seen = new Set<string>();
    return text.split(PATTERN).map((chunk, i) => {
      const id = i % 2 === 1 ? ID_OF.get(chunk) : undefined;
      if (!id || seen.has(id)) return chunk;
      seen.add(id);
      return (
        <Term key={i} id={id}>
          {chunk}
        </Term>
      );
    });
  }, [text]);
  return <>{parts}</>;
}
