import type { Order } from "@/lib/types/domain";

/** Advocate service level: certificate within 5 working days of the order. */
export const ADVOCATE_SLA_WORKING_DAYS = 5;
const DAY = 86_400_000;

export function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setTime(d.getTime() + DAY);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}

export interface Sla {
  dueAt: Date;
  /** "MET" once the certificate is issued on time; "LATE" if issued after; otherwise running. */
  state: "RUNNING" | "OVERDUE" | "MET" | "LATE";
  msLeft: number;
}

export function advocateSla(order: Order, now = new Date()): Sla | null {
  if (!order.assignedAdvocate) return null;
  const dueAt = addWorkingDays(new Date(order.createdAt), ADVOCATE_SLA_WORKING_DAYS);
  if (order.certificate) {
    return { dueAt, state: new Date(order.certificate.issuedAt) <= dueAt ? "MET" : "LATE", msLeft: 0 };
  }
  const msLeft = dueAt.getTime() - now.getTime();
  return { dueAt, state: msLeft >= 0 ? "RUNNING" : "OVERDUE", msLeft };
}

/**
 * Estimated completion (mutation certified), from the current stage:
 * advocate SLA → registration ~7 days → mutation ~30 days (15-day objection notice + certification).
 */
export function estimatedCompletion(order: Order, now = new Date()): Date | null {
  if (order.mutation?.status === "CERTIFIED") return new Date(order.mutation.updatedAt);
  if (order.certificate?.verdict === "RED_FLAG") return null;
  if (order.registration) {
    const base = new Date(order.registration.registeredAt).getTime();
    return new Date(Math.max(base + 30 * DAY, now.getTime() + 3 * DAY));
  }
  const sla = advocateSla(order, now);
  const titleDone = order.certificate ? new Date(order.certificate.issuedAt) : sla ? new Date(Math.max(sla.dueAt.getTime(), now.getTime())) : now;
  return new Date(titleDone.getTime() + 7 * DAY + 30 * DAY);
}

export function formatCountdown(ms: number): string {
  const abs = Math.abs(ms);
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}
