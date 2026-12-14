import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** ₹ with Indian digit grouping (12,34,567). */
export function formatINR(value: number): string {
  if (!Number.isFinite(value)) return "₹0";
  return inrFormatter.format(Math.round(value));
}

/** Compact Indian notation: ₹1.25 Cr, ₹48.5 L. */
export function formatINRCompact(value: number): string {
  const v = Math.abs(value);
  if (v >= 1e7) return `₹${(value / 1e7).toFixed(2).replace(/\.00$/, "")} Cr`;
  if (v >= 1e5) return `₹${(value / 1e5).toFixed(2).replace(/\.00$/, "")} L`;
  return formatINR(value);
}

export function formatNumber(value: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: maxFractionDigits }).format(value);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
