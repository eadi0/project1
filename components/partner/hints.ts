import type { LookupResponse } from "@/lib/api/lookup-response";

export interface Hint {
  tone: "ok" | "warn";
  text: string;
}

/** Rule-engine pre-screen shown next to each checklist item to speed up the advocate's review. */
export function checklistHints(data: LookupResponse): Record<string, Hint> {
  const r = data.record;
  const ids = new Set(data.propertyCheck.findings.filter((f) => f.severity !== "PASS").map((f) => f.ruleId.split("-").slice(1).join("-")));
  const has = (frag: string) => Array.from(ids).some((id) => id.includes(frag));
  const pendingMut = r.mutations.filter((m) => m.status === "PENDING");
  const gaps = r.titleChain.filter((t) => !t.verified);
  const civil = r.litigation.filter((l) => l.status === "PENDING" && /court/i.test(l.forum) && !/tehsildar|sdo|collector|tribunal/i.test(l.forum));
  const revenue = r.litigation.filter((l) => l.status === "PENDING" && /tehsildar|sdo|collector|tribunal|rts/i.test(l.forum));

  return {
    "owner-id-match": { tone: "ok", text: `${r.owners.length} owner(s) on record: ${r.owners.map((o) => o.name).join("; ")}` },
    "all-heirs-consent": r.owners.some((o) => o.remark) || pendingMut.some((m) => /heir|varas|inherit/i.test(m.type))
      ? { tone: "warn", text: r.owners.find((o) => o.remark)?.remark ?? "Heirship mutation pending" }
      : { tone: "ok", text: "No pending heirship entry." },
    "chain-30y": gaps.length ? { tone: "warn", text: `${gaps.length} link(s) not matched to a registered document: ${gaps.map((g) => `${g.year} ${g.instrument}`).join(", ")}` } : { tone: "ok", text: `${r.titleChain.length} links, all matched.` },
    "nil-ec": r.encumbrances.length ? { tone: "warn", text: r.encumbrances.map((e) => `${e.kind.replace("_", " ").toLowerCase()} — ${e.holder}`).join("; ") } : { tone: "ok", text: "No charge on public record." },
    "mutation-certified": pendingMut.length ? { tone: "warn", text: `${pendingMut.length} pending: ${pendingMut.map((m) => m.number).join(", ")}` } : { tone: "ok", text: "All entries certified." },
    "land-use-conversion": r.landClass === "AGRICULTURAL"
      ? { tone: "warn", text: `Agricultural; planning zone ${r.planningZone.toLowerCase()}.` }
      : { tone: "ok", text: `${r.landClass.replace("_", " ").toLowerCase()} — ${r.naOrderRef ?? "order on record"}` },
    "tenure-restrictions": has("CLASS2") || has("GRANT") || has("PTCL") || has("TUKDE") || has("REVENUE-SITE")
      ? { tone: "warn", text: data.propertyCheck.findings.filter((f) => /CLASS2|GRANT|PTCL|TUKDE|REVENUE-SITE/.test(f.ruleId)).map((f) => f.title.en).join("; ") }
      : { tone: "ok", text: `Tenure ${r.tenure.replaceAll("_", " ").toLowerCase()}; no restriction flagged.` },
    "layout-approval": r.layoutApproved === false ? { tone: "warn", text: "Layout not sanctioned." } : { tone: "ok", text: r.layoutApproved ? "Sanctioned layout on record." : "Not a layout plot." },
    "rera-check": r.reraRegistered === false ? { tone: "warn", text: "Plotted project NOT RERA-registered." } : { tone: "ok", text: r.reraRegistered ? "RERA registration found." : "Not applicable (individual parcel)." },
    "ecourts-civil": civil.length ? { tone: "warn", text: civil.map((c) => `${c.caseNumber} (${c.forum})`).join("; ") } : { tone: "ok", text: "Preliminary search: no civil case." },
    "revenue-court": revenue.length ? { tone: "warn", text: revenue.map((c) => `${c.caseNumber} (${c.forum})`).join("; ") } : { tone: "ok", text: "Preliminary search: no revenue case." },
    "acquisition-reservation": r.acquisitionNotified ? { tone: "warn", text: "Acquisition / reservation notified." } : { tone: "ok", text: "No notification found." },
  };
}
