import { cn } from "@/lib/cn";

export function Sparkline({
  values,
  className,
  strokeWidth = 1.8,
}: {
  values: Array<number | null>;
  className?: string;
  strokeWidth?: number;
}) {
  const numbers = values.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );

  if (numbers.length < 2) {
    return (
      <div
        className={cn(
          "flex h-9 w-full items-center text-[11px] text-zinc-600",
          className,
        )}
      >
        Sin tendencia
      </div>
    );
  }

  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const range = max - min || 1;

  const points = numbers
    .map((value, index) => {
      const x = (index / (numbers.length - 1)) * 100;
      const y = 34 - ((value - min) / range) * 28;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      role="img"
      aria-label="Tendencia de los últimos días"
      className={cn("h-9 w-full", className)}
    >
      <polygon
        points={`0,40 ${points} 100,40`}
        fill="currentColor"
        opacity={0.1}
      />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
