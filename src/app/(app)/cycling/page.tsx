import type { Metadata } from "next";
import {
  AlertTriangle,
  Bike,
  Flame,
  Gauge,
  HeartPulse,
  Mountain,
  Route,
  Timer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { HydrationCalculator } from "@/components/cycling/hydration-calculator";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Sparkline } from "@/components/ui/sparkline";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import { getCyclingData } from "@/lib/queries";
import type { CyclingData, Terrain, Workout } from "@/lib/types";

export const metadata: Metadata = { title: "Ciclismo" };
export const dynamic = "force-dynamic";

const decimalFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 1,
});
const integerFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
});
const ratioFormatter = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

function terrainLabel(terrain: Terrain | null): string {
  if (terrain === "road") return "Asfalto";
  if (terrain === "gravel") return "Gravel";
  if (terrain === "indoor") return "Rodillo";
  return "—";
}

function terrainClass(terrain: Terrain | null): string {
  if (terrain === "gravel") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-300";
  }
  if (terrain === "indoor") {
    return "border-sky-400/20 bg-sky-400/10 text-sky-300";
  }
  if (terrain === "road") {
    return "border-lime-400/20 bg-lime-400/10 text-lime-300";
  }
  return "border-white/10 bg-white/[0.03] text-zinc-400";
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function Delta({
  current,
  previous,
  unit,
}: {
  current: number;
  previous: number;
  unit: string;
}) {
  const difference = Number((current - previous).toFixed(1));

  if (difference === 0) {
    return (
      <span className="text-[10px] text-zinc-500">= sin cambios</span>
    );
  }

  const positive = difference > 0;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[10px]",
        positive ? "text-lime-300" : "text-zinc-500",
      )}
    >
      {positive ? (
        <TrendingUp className="size-3" />
      ) : (
        <TrendingDown className="size-3" />
      )}
      {positive ? "+" : "−"}
      {decimalFormatter.format(Math.abs(difference))} {unit}
    </span>
  );
}

function RideMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-xs sm:block sm:text-right">
      <span className="text-[10px] uppercase tracking-wide text-zinc-600 sm:hidden">
        {label}
      </span>
      <span className="tabular text-zinc-300">{value}</span>
    </div>
  );
}

function DataError({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="CARGA & PROGRESO"
        title="Ciclismo"
        subtitle="No se pudieron cargar las salidas."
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
          </div>
        </div>
      </Card>
    </div>
  );
}

export default async function CyclingPage() {
  let data: CyclingData;
  try {
    data = await getCyclingData();
  } catch (error) {
    return <DataError message={getErrorMessage(error)} />;
  }

  const { weekly, previousWeek, efficiency, weeklyBars, recentRides } = data;
  const maxKm = Math.max(...weeklyBars.map((bucket) => bucket.km), 1);
  const hasWeeklyVolume = weeklyBars.some((bucket) => bucket.km > 0);
  const latestEfficiency =
    efficiency.points.length > 0
      ? efficiency.points[efficiency.points.length - 1]
      : null;

  const weeklyCards = [
    {
      label: "Horas",
      value: decimalFormatter.format(weekly.hours),
      unit: "h",
      icon: Timer,
      iconClass: "text-sky-300",
      delta: (
        <Delta
          current={weekly.hours}
          previous={previousWeek.hours}
          unit="h"
        />
      ),
    },
    {
      label: "Distancia",
      value: decimalFormatter.format(weekly.km),
      unit: "km",
      icon: Route,
      iconClass: "text-lime-300",
      delta: (
        <Delta
          current={weekly.km}
          previous={previousWeek.km}
          unit="km"
        />
      ),
    },
    {
      label: "Desnivel",
      value: integerFormatter.format(weekly.elevation),
      unit: "m",
      icon: Mountain,
      iconClass: "text-amber-300",
      delta: (
        <span className="text-[10px] text-zinc-500">
          {weekly.rides} salidas
        </span>
      ),
    },
    {
      label: "Calorías",
      value: integerFormatter.format(weekly.kcal),
      unit: "kcal",
      icon: Flame,
      iconClass: "text-rose-300",
      delta: (
        <span className="text-[10px] text-zinc-500">últimos 7 días</span>
      ),
    },
  ];

  return (
    <div className="space-y-5 lg:space-y-6">
      <PageHeader
        eyebrow="CARGA & PROGRESO"
        title="Ciclismo"
        subtitle="Guerciotti Greto · carretera y gravel · Zona 2 real por debajo de 155 lpm."
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-400/20 bg-lime-400/10 px-2.5 py-1 text-[11px] font-semibold text-lime-300">
          <HeartPulse className="size-3" />
          Z2 &lt;155 lpm
        </span>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {weeklyCards.map((card) => {
          const Icon = card.icon;

          return (
            <Card key={card.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">
                  {card.label}
                </span>
                <Icon className={cn("size-4", card.iconClass)} />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tabular tracking-tight text-zinc-50">
                  {card.value}
                </span>
                <span className="text-[11px] text-zinc-500">{card.unit}</span>
              </div>
              <div className="mt-1">{card.delta}</div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Route className="size-4 text-lime-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Volumen por semana
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500">4 semanas</span>
            </div>

            {hasWeeklyVolume ? (
              <div className="mt-5 flex h-44 items-end gap-3 sm:gap-5">
                {weeklyBars.map((bucket) => {
                  const height = Math.max(
                    4,
                    Math.round((bucket.km / maxKm) * 100),
                  );

                  return (
                    <div
                      key={bucket.start}
                      className="flex min-w-0 flex-1 flex-col items-center gap-2"
                    >
                      <span className="text-[10px] tabular text-zinc-400">
                        {decimalFormatter.format(bucket.km)} km
                      </span>
                      <div className="flex h-28 w-full items-end">
                        <div
                          className="w-full rounded-t-lg bg-gradient-to-t from-lime-400/35 to-lime-400 transition-[height] duration-500"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-zinc-500">
                        {bucket.label}
                      </span>
                      <span className="text-[10px] tabular text-zinc-600">
                        {decimalFormatter.format(bucket.hours)} h
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-8 text-center text-xs leading-5 text-zinc-500">
                Sin kilómetros registrados en las últimas 4 semanas.
              </p>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="size-4 text-lime-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Eficiencia aeróbica
                </h2>
              </div>
              <span className="rounded-full border border-lime-400/20 bg-lime-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-lime-300">
                Z2
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold tabular tracking-tight text-zinc-50">
                {efficiency.current !== null
                  ? ratioFormatter.format(efficiency.current)
                  : "—"}
              </span>
              <span className="pb-1 text-[11px] text-zinc-500">
                km/h por lpm
              </span>
              {efficiency.average !== null ? (
                <span className="pb-1 text-[11px] text-zinc-500">
                  · media {ratioFormatter.format(efficiency.average)}
                </span>
              ) : null}
            </div>

            <Sparkline
              values={efficiency.points.map((point) => point.value)}
              className="mt-3 text-lime-400"
            />

            {latestEfficiency ? (
              <p className="mt-2 text-[11px] text-zinc-500">
                Última salida Z2:{" "}
                {decimalFormatter.format(latestEfficiency.speedKmh)} km/h ·{" "}
                {latestEfficiency.avgHr} lpm
              </p>
            ) : (
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                Aún no hay salidas con pulso medio por debajo de 155 lpm.
                Registra una ruta Z2 para empezar a medir la eficiencia.
              </p>
            )}

            <p className="mt-3 text-[11px] leading-5 text-zinc-600">
              Velocidad media dividida por pulso medio. Solo salidas con pulso
              medio inferior a 155 lpm.
            </p>
          </Card>
        </div>

        <HydrationCalculator />
      </div>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bike className="size-4 text-lime-300" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Historial de salidas
            </h2>
          </div>
          <span className="text-[11px] text-zinc-500">
            {recentRides.length} salidas
          </span>
        </div>

        {recentRides.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-8 text-center text-xs leading-5 text-zinc-500">
            Sin salidas registradas. Sincroniza Apple Health/Fitness mediante
            los Atajos de iOS.
          </p>
        ) : (
          <div className="mt-3">
            <div className="hidden grid-cols-[1.5fr_repeat(4,minmax(0,1fr))] gap-3 border-b border-white/[0.06] pb-2 text-[10px] uppercase tracking-wide text-zinc-600 sm:grid">
              <span>Salida</span>
              <span className="text-right">Distancia</span>
              <span className="text-right">Pulso medio</span>
              <span className="text-right">Calorías</span>
              <span className="text-right">Desnivel</span>
            </div>

            <div className="divide-y divide-white/[0.04]">
              {recentRides.slice(0, 15).map((ride: Workout) => (
                <div
                  key={ride.id}
                  className="grid gap-2 py-3 sm:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))] sm:items-center sm:gap-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
                      <Bike className="size-4 text-lime-300" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-zinc-200">
                        {formatDateTime(ride.date)}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                        <span
                          className={cn(
                            "rounded-full border px-1.5 py-0.5 text-[10px]",
                            terrainClass(ride.terrain),
                          )}
                        >
                          {terrainLabel(ride.terrain)}
                        </span>
                        {formatDuration(ride.duration_min)}
                      </p>
                    </div>
                  </div>

                  <RideMetric
                    label="Distancia"
                    value={`${decimalFormatter.format(ride.distance_km ?? 0)} km`}
                  />
                  <RideMetric
                    label="Pulso medio"
                    value={
                      ride.avg_hr !== null ? `${ride.avg_hr} lpm` : "—"
                    }
                  />
                  <RideMetric
                    label="Calorías"
                    value={`${integerFormatter.format(ride.active_kcal)} kcal`}
                  />
                  <RideMetric
                    label="Desnivel"
                    value={
                      ride.elevation_m !== null
                        ? `${integerFormatter.format(ride.elevation_m)} m`
                        : "—"
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
