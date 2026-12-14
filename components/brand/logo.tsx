import { cn } from "@/lib/utils";

/** ZameenCheck mark: a shield enclosing a surveyed plot with a check. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <path d="M16 2.5 4.5 7v8.2c0 7.1 4.9 12.4 11.5 14.3 6.6-1.9 11.5-7.2 11.5-14.3V7L16 2.5Z" fill="#0F3D3E" />
      <path d="M9.5 12.5h13v9.2h-13z" fill="none" stroke="#6FB0AA" strokeWidth="1.3" strokeDasharray="2 1.6" />
      <path d="m12.2 17.1 2.7 2.7 5.4-5.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
