import type { Metadata } from "next";
import {
  AlertTriangle,
  Dumbbell,
  History,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { GymSession } from "@/components/gym/gym-session";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import { getGymData } from "@/lib/queries";
import { FULL_BODY_TEMPLATE, suggestedRir } from "@/lib/training";
import type { GymData } from "@/lib/types";

export const metadata: Metadata = { title: "Gimnasio" };
export const dynamic = "force-dynamic";

const volumeFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 1,
});

function DataError({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="MODO ENTRENO"
        title="Gimnasio"
        subtitle="No se pudo cargar la sesión."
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

export default async function GymPage() {
  let data: GymData;
  try {
    data = await getGymData();
  } catch (error) {
    return <DataError message={getErrorMessage(error)} />;
  }

  const lowerRir = suggestedRir(
    "lower",
    data.quadSoreness,
    data.latestAnalysis?.gym_advice,
  );
  const upperRir = suggestedRir(
    "upper",
    data.quadSoreness,
    data.latestAnalysis?.gym_advice,
  );
  const todayLogs = data.todaySession?.logs ?? [];

  return (
    <div className="space-y-5 lg:space-y-6">
      <PageHeader
        eyebrow="MODO ENTRENO"
        title="Gimnasio"
        subtitle="Full Body · 2 series efectivas por ejercicio · RIR ajustado a tu recuperación."
      />

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr] lg:items-start">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Dumbbell className="size-4 text-lime-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Objetivo de hoy
                </h2>
              </div>
              {data.quadSoreness !== null ? (
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-400">
                  Cuádriceps {data.quadSoreness}/5
                </span>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
                <p className="text-[11px] text-zinc-500">Tren inferior</p>
                <p className="mt-1 text-2xl font-semibold text-lime-300">
                  RIR {lowerRir}
                </p>
                <p className="text-[11px] text-zinc-600">
                  Leg Press · SLDL
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
                <p className="text-[11px] text-zinc-500">Tren superior</p>
                <p className="mt-1 text-2xl font-semibold text-sky-300">
                  RIR {upperRir}
                </p>
                <p className="text-[11px] text-zinc-600">
                  Lat Pulldown · Press
                </p>
              </div>
            </div>

            {data.quadSoreness !== null && data.quadSoreness >= 3 ? (
              <div className="mt-3 flex gap-2 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
                <p className="text-xs leading-5 text-amber-200">
                  Cuádriceps cargados: Leg Press y SLDL a RIR 2. Elimina el
                  cardio post-pesas.
                </p>
              </div>
            ) : null}

            {data.latestAnalysis?.gym_advice ? (
              <div className="mt-3 rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  <Sparkles className="size-3 text-lime-400/80" />
                  Coach
                </p>
                <p className="mt-1 text-xs leading-5 text-zinc-300">
                  {data.latestAnalysis.gym_advice}
                </p>
              </div>
            ) : null}
          </Card>

          <GymSession
            exercises={FULL_BODY_TEMPLATE}
            initialLogs={todayLogs}
            initialWorkoutId={data.todaySession?.workout.id ?? null}
            lowerRir={lowerRir}
            upperRir={upperRir}
          />
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-lime-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Sesión de hoy
                </h2>
              </div>
            </div>

            {data.todaySession ? (
              <>
                <p className="mt-3 text-2xl font-semibold tabular text-zinc-50">
                  {todayLogs.length}
                  <span className="ml-1.5 text-xs font-normal text-zinc-500">
                    series registradas
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  {volumeFormatter.format(
                    todayLogs.reduce(
                      (total, log) => total + log.weight_kg * log.reps,
                      0,
                    ),
                  )}{" "}
                  kg de volumen · RIR objetivo {lowerRir}/{upperRir}
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                Sin series todavía. Al guardar la primera se crea la sesión
                automáticamente.
              </p>
            )}
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <History className="size-4 text-zinc-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Historial reciente
              </h2>
            </div>

            {data.recentSessions.length === 0 ? (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                Aún no hay sesiones de fuerza registradas.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.recentSessions.slice(0, 4).map((session) => {
                  const volume = session.logs.reduce(
                    (total, log) => total + log.weight_kg * log.reps,
                    0,
                  );

                  return (
                    <div
                      key={session.workout.id}
                      className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-zinc-200">
                          {formatDateTime(session.workout.date)}
                        </p>
                        <span className="text-[10px] text-zinc-500">
                          {session.logs.length} series
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {session.logs.length === 0
                          ? "Sin series registradas"
                          : `${volumeFormatter.format(volume)} kg de volumen`}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
