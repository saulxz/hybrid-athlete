import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bike,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  Moon,
  Utensils,
} from "lucide-react";
import { CopyContextButton } from "@/components/today/copy-context";
import { QuadSoreness } from "@/components/today/quad-soreness";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Sparkline } from "@/components/ui/sparkline";
import {
  READINESS_META,
  ReadinessBadge,
  isReadinessStatus,
} from "@/components/ui/readiness";
import { getAiProviderLabel } from "@/lib/ai";
import { cn } from "@/lib/cn";
import {
  appDateOf,
  formatLongDate,
  formatShortDate,
  todayISO,
} from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import { getTodayData } from "@/lib/queries";
import type { DailyHealth, Terrain, TodayData } from "@/lib/types";

export const metadata: Metadata = { title: "Hoy" };
export const dynamic = "force-dynamic";

type HealthMetricKey = "resting_hr" | "hrv_ms" | "sleep_hours";

const METRICS: Array<{
  key: HealthMetricKey;
  label: string;
  unit: string;
  icon: typeof HeartPulse;
  iconClass: string;
  sparkClass: string;
}> = [
  {
    key: "resting_hr",
    label: "Pulso en reposo",
    unit: "lpm",
    icon: HeartPulse,
    iconClass: "text-rose-400",
    sparkClass: "text-rose-400",
  },
  {
    key: "hrv_ms",
    label: "HRV",
    unit: "ms",
    icon: Activity,
    iconClass: "text-lime-400",
    sparkClass: "text-lime-400",
  },
  {
    key: "sleep_hours",
    label: "Sueño",
    unit: "h",
    icon: Moon,
    iconClass: "text-indigo-400",
    sparkClass: "text-indigo-400",
  },
];

function latestValue(
  rows: DailyHealth[],
  key: HealthMetricKey,
): number | null {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const value = rows[index][key];
    if (value !== null) return value;
  }
  return null;
}

function averageValue(
  rows: DailyHealth[],
  key: HealthMetricKey,
): number | null {
  const values = rows
    .map((row) => row[key])
    .filter((value): value is number => value !== null);

  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function formatMetric(value: number | null, digits: number): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: digits,
  }).format(value);
}

function terrainLabel(terrain: Terrain | null): string | null {
  if (terrain === "road") return "Asfalto";
  if (terrain === "gravel") return "Gravel";
  if (terrain === "indoor") return "Rodillo";
  return null;
}

function DataError({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="READINESS & COACH"
        title="Hoy"
        subtitle="No se pudo cargar el dashboard."
      />
      <Card className="border-rose-400/20 bg-rose-400/[0.04]">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-400/10 text-rose-300">
            <AlertTriangle className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-rose-200">
              Error cargando los datos
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-400">{message}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Revisa la conexión con Supabase y que la migración
              001_init.sql esté aplicada.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default async function TodayPage() {
  const date = todayISO();

  let data: TodayData;
  try {
    data = await getTodayData();
  } catch (error) {
    return <DataError message={getErrorMessage(error)} />;
  }

  const rawStatus =
    data.today?.readiness_status ??
    data.latestAnalysis?.analysis.status ??
    null;
  const status = isReadinessStatus(rawStatus) ? rawStatus : null;
  const meta = status ? READINESS_META[status] : null;
  const analysis = data.latestAnalysis?.analysis ?? null;
  const recentWorkouts = data.workouts7.slice(0, 5);
  const aiLabel = getAiProviderLabel();

  const adviceItems = analysis
    ? [
        {
          icon: Bike,
          label: "Ciclismo",
          text: analysis.cycling_advice,
          accent: "bg-lime-400/10 text-lime-300",
        },
        {
          icon: Dumbbell,
          label: "Fuerza",
          text: analysis.gym_advice,
          accent: "bg-sky-400/10 text-sky-300",
        },
        {
          icon: Utensils,
          label: "Nutrición",
          text: analysis.nutrition_note,
          accent: "bg-amber-400/10 text-amber-300",
        },
      ]
    : [];

  return (
    <div className="space-y-5 lg:space-y-6">
      <PageHeader
        eyebrow="READINESS & COACH"
        title="Hoy"
        subtitle={formatLongDate(date)}
      >
        <CopyContextButton data={data} />
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="space-y-4">
          <Card
            className={cn(
              "relative overflow-hidden p-5 sm:p-6",
              meta ? meta.border : "border-white/[0.06]",
            )}
          >
            <div
              className={cn(
                "pointer-events-none absolute -right-20 -top-24 size-60 rounded-full blur-3xl",
                meta ? meta.bg : "bg-lime-400/5",
              )}
            />

            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
                  Estado de hoy
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {status ? (
                    <ReadinessBadge status={status} />
                  ) : (
                    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Sin datos
                    </span>
                  )}
                  {analysis && data.latestAnalysis ? (
                    <span className="text-[11px] text-zinc-500">
                      {data.latestAnalysis.date === date
                        ? "Actualizado hoy"
                        : `Análisis del ${formatShortDate(data.latestAnalysis.date)}`}
                    </span>
                  ) : null}
                </div>

                <h2 className="mt-4 max-w-xl text-balance text-xl font-semibold leading-snug tracking-tight text-zinc-50 sm:text-2xl">
                  {analysis?.headline ??
                    "Sincroniza salud y recalcula para ver tu veredicto diario."}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
                  {analysis
                    ? "Consejo del coach basado en los últimos 14 días."
                    : "Cuando Apple Health envíe tus métricas, la IA generará el consejo de bici, fuerza y nutrición."}
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-1.5 rounded-full border border-white/10 bg-zinc-950/70 p-2">
                {(["red", "yellow", "green"] as const).map((tone) => (
                  <span
                    key={tone}
                    className={cn(
                      "size-3 rounded-full transition-colors",
                      tone === status
                        ? READINESS_META[tone].dot
                        : "bg-white/10",
                    )}
                  />
                ))}
              </div>
            </div>

            {analysis ? (
              <div className="relative mt-5 grid gap-2.5">
                {adviceItems.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className="flex gap-3 rounded-xl border border-white/[0.05] bg-zinc-950/40 p-3.5"
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg",
                          item.accent,
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                          {item.label}
                        </p>
                        <p className="mt-1 text-sm leading-6 text-zinc-300">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            {METRICS.map((metric) => {
              const value = latestValue(data.last7, metric.key);
              const average = averageValue(data.last7, metric.key);
              const digits = metric.key === "sleep_hours" ? 1 : 0;
              const Icon = metric.icon;

              return (
                <Card key={metric.key} className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500">
                      {metric.label}
                    </span>
                    <Icon className={cn("size-4", metric.iconClass)} />
                  </div>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold tabular tracking-tight text-zinc-50">
                      {formatMetric(value, digits)}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {metric.unit}
                    </span>
                  </div>

                  <Sparkline
                    values={data.last7.map((row) => row[metric.key])}
                    className={cn("mt-2", metric.sparkClass)}
                  />

                  <p className="mt-1 text-[11px] text-zinc-600">
                    media 7d ·{" "}
                    {average === null
                      ? "—"
                      : `${formatMetric(average, digits)} ${metric.unit}`}
                  </p>
                </Card>
              );
            })}
          </div>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                Últimos entrenos
              </h2>
              <span className="text-[11px] text-zinc-500">7 días</span>
            </div>

            {recentWorkouts.length === 0 ? (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                Sin entrenos sincronizados todavía. Los Atajos de iOS pueden
                enviarlos desde Apple Salud/Fitness.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-white/[0.05]">
                {recentWorkouts.map((workout) => {
                  const terrain = terrainLabel(workout.terrain);

                  return (
                    <div
                      key={workout.id}
                      className="flex items-center gap-3 py-2.5"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
                        {workout.type === "cycling" ? (
                          <Bike className="size-4 text-lime-300" />
                        ) : (
                          <Dumbbell className="size-4 text-sky-300" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-zinc-200">
                          {workout.type === "cycling" ? "Ciclismo" : "Fuerza"}
                          {terrain ? ` · ${terrain}` : ""}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {formatShortDate(appDateOf(workout.date))} ·{" "}
                          {workout.duration_min} min
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-xs text-zinc-400">
                        {workout.distance_km !== null
                          ? `${formatMetric(workout.distance_km, 1)} km`
                          : `${formatMetric(workout.active_kcal, 0)} kcal`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <QuadSoreness
            initialQuad={data.today?.quad_soreness ?? null}
            aiLabel={aiLabel}
          />

          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bike className="size-4 text-lime-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Guerciotti Greto
                </h2>
              </div>
              <Link
                href="/garage"
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-lime-300/90 transition hover:text-lime-200"
              >
                Garaje
                <ChevronRight className="size-3.5" />
              </Link>
            </div>

            {data.bike ? (
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                    Total
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular text-zinc-200">
                    {formatMetric(data.bike.total_km, 0)} km
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                    Engrase
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular text-zinc-200">
                    {formatMetric(data.bike.km_since_lube, 0)} km
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                    Cadena
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular text-zinc-200">
                    {formatMetric(data.bike.chain_km_total, 0)} km
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                Sin datos de mantenimiento. Ejecuta la migración inicial.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
