import type { ReadinessStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

export const READINESS_META = {
  green: {
    label: "Verde",
    title: "Listo para entrenar",
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    bg: "bg-emerald-400/10",
    border: "border-emerald-400/25",
    bar: "bg-emerald-400",
  },
  yellow: {
    label: "Amarillo",
    title: "Ajusta la carga",
    dot: "bg-amber-400",
    text: "text-amber-300",
    bg: "bg-amber-400/10",
    border: "border-amber-400/25",
    bar: "bg-amber-400",
  },
  red: {
    label: "Rojo",
    title: "Prioriza recuperar",
    dot: "bg-rose-400",
    text: "text-rose-300",
    bg: "bg-rose-400/10",
    border: "border-rose-400/25",
    bar: "bg-rose-400",
  },
} as const;

export function ReadinessBadge({
  status,
  className,
}: {
  status: ReadinessStatus;
  className?: string;
}) {
  const meta = READINESS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
        meta.bg,
        meta.border,
        meta.text,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function isReadinessStatus(
  value: string | null | undefined,
): value is ReadinessStatus {
  return value === "green" || value === "yellow" || value === "red";
}
