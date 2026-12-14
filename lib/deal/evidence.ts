import type { LandRecord, Order, StageKey } from "@/lib/types/domain";
import { formatDate, formatINR } from "@/lib/utils";

export type EvidenceStatus = "ok" | "warn" | "bad" | "pending";

export interface Evidence {
  label: string;
  detail?: string;
  status: EvidenceStatus;
}

/**
 * Snippets shown under each timeline stage: what was actually fetched or
 * verified. Advocate-dependent items read "pending" until the checklist says otherwise.
 */
export function stageEvidence(order: Order, record: LandRecord): Record<StageKey, Evidence[]> {
  const ka = record.stateCode === "KA";
  const ror = ka ? "RTC (Pahani)" : "7/12 Extract";
  const mapName = ka ? "Survey sketch" : "Bhu-Naksha";
  const year = new Date(order.createdAt).getFullYear();
  const window = `${year - 30}–${year}`;
  const ans = (id: string) => order.checklist[id]?.answer ?? null;
  const note = (id: string) => order.checklist[id]?.note || undefined;
  const variance = ((record.mapMatch.mapAreaSqm - record.mapMatch.recordAreaSqm) / record.mapMatch.recordAreaSqm) * 100;
  const pendingMut = record.mutations.filter((m) => m.status === "PENDING");

  const fromCheck = (id: string, ok: string, bad: string, pending: string): Evidence => {
    const a = ans(id);
    if (a === "PASS") return { label: ok, detail: note(id), status: "ok" };
    if (a === "FAIL") return { label: bad, detail: note(id), status: "bad" };
    if (a === "NA") return { label: `${ok} (not applicable)`, detail: note(id), status: "ok" };
    return { label: pending, status: "pending" };
  };

  const answered = Object.values(order.checklist).filter((c) => c.answer).length;

  return {
    PUBLIC_RECORD_PULL: [
      { label: `${ror} verified`, detail: `${record.lastFetchedFrom} · ${formatDate(record.lastUpdated)}`, status: "ok" },
      { label: `ULPIN ${record.ulpin} matched`, status: "ok" },
      {
        label: `${mapName} area ${record.mapMatch.status === "MATCH" ? "matches" : "differs"} (${variance > 0 ? "+" : ""}${variance.toFixed(1)}%)`,
        detail: record.mapMatch.note,
        status: record.mapMatch.status === "MATCH" ? "ok" : record.mapMatch.status === "PARTIAL" ? "warn" : "bad",
      },
      ...pendingMut.map((m) => ({ label: `Pending ${ka ? "MR" : "Ferfar"} ${m.number}: ${m.type}`, detail: m.summary, status: "warn" as const })),
    ],
    EC_SEARCH_30Y: [
      fromCheck("nil-ec", `Nil EC ${window}`, `Charges found in EC ${window}`, `EC / Index-II search ${window} in progress`),
      ...record.encumbrances.map((e) => ({
        label: `${e.kind === "BANK_CHARGE" ? "Bank charge" : e.kind.replace("_", " ").toLowerCase()}: ${e.holder}`,
        detail: `${e.amount ? `${formatINR(e.amount)} · ` : ""}since ${formatDate(e.since)} — on public record`,
        status: "warn" as const,
      })),
      fromCheck("chain-30y", `30-year chain traced (${record.titleChain.length} links)`, "Break in the 30-year chain", "Tracing 30-year chain of title"),
      fromCheck("mutation-certified", "All mutations certified", "Uncertified mutation on record", "Checking mutation certification"),
    ],
    ECOURTS_CHECK: [
      fromCheck("ecourts-civil", "e-Courts & DRT: no case found", "Civil / DRT case found", "e-Courts & DRT search in progress"),
      fromCheck("revenue-court", "Revenue courts: no case found", "Revenue-court case found", "Revenue-court search in progress"),
      ...record.litigation
        .filter((l) => l.status === "PENDING")
        .map((l) => ({ label: `${l.caseNumber} · ${l.forum}`, detail: l.summary, status: "bad" as const })),
    ],
    ADVOCATE_SIGNOFF: order.certificate
      ? [
          {
            label: `Certificate ${order.certificate.certificateNo} — ${order.certificate.verdict.replace("_", " ").toLowerCase()}`,
            detail: `${order.certificate.advocate.name} · ${formatDate(order.certificate.issuedAt)}`,
            status: order.certificate.verdict === "CLEAR" ? "ok" : order.certificate.verdict === "NEEDS_ACTION" ? "warn" : "bad",
          },
        ]
      : order.assignedAdvocate
        ? [{ label: `12-point checklist: ${answered}/12 answered`, status: "pending" }]
        : [{ label: "No title report on this order", status: "pending" }],
    SRO_REGISTRATION: order.registration
      ? [{ label: `Deed ${order.registration.documentNo} registered`, detail: `${order.registration.sro} · ${formatDate(order.registration.registeredAt)}`, status: "ok" }]
      : [{ label: "Awaiting registration at the Sub-Registrar", status: "pending" }],
    MUTATION_TRACKER: order.mutation
      ? [
          {
            label: `${order.mutation.entryNumber} — ${order.mutation.status.replace("_", " ").toLowerCase()}`,
            detail: `Updated ${formatDate(order.mutation.updatedAt)}`,
            status: order.mutation.status === "CERTIFIED" ? "ok" : "pending",
          },
        ]
      : [{ label: "Starts after registration", status: "pending" }],
  };
}
