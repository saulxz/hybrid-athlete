import type { Metadata } from "next";
import {
  AlertTriangle,
  Bike,
  Droplets,
  Gauge,
  Link2,
  Route,
} from "lucide-react";
import { CleanButton } from "@/components/garage/clean-button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import { getGarageData } from "@/lib/queries";
import type { GarageData, Terrain } from "@/lib/types";

export const metadata: Metadata = { title: "Garaje" };
export const dynamic = "force-dynamic";

const decimalFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 1,
});
const integerFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
});

const TONES = {
  green: {
    text: "text-lime-300",
    border: "border-lime-400/20",
    bg: "bg-lime-400/10",
    bar: "bg-lime-400",
  },
  yellow: {
    text: "text-amber-300",
    border: "border-amber-400/20",
    bg: "bg-amber-400/10",
    bar: "bg-amber-400",
  },
  red: {
    text: "text-rose-300",
    border: "border-rose-400/20",
    bg: "bg-rose-400/10",
    bar: "bg-rose-400",
  },
} as const;

type Tone = keyof typeof TONES;

const FALLBACK_PRESETS = {
  road: { front: 3.4, rear: 3.6 },
  gravel: { front: 2.6, rear: 2.8 },
};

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

function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: Tone;
}) {
  const styles = TONES[tone];

  return (
    <span
      className={cn(
        "rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
        styles.bg,
        styles.border,
        styles.text,
      )}
    >
      {label}
    </span>
  );
}

function DataError({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="GUERCIOTTI GRETO"
        title="Garaje"
        subtitle="No se pudo cargar el mantenimiento."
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

export default async function GaragePage() {
  let data: GarageData;
  try {
    data = await getGarageData();
  } catch (error) {
    return <DataError message={getErrorMessage(error)} />;
  }

  const bike = data.bike;

  if (!bike) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="GUERCIOTTI GRETO"
          title="Garaje"
          subtitle="Mantenimiento de cadena, engrase y presiones."
        />
        <Card>
          <EmptyState
            icon={Bike}
            title="Sin datos de la bici"
            description="Ejecuta supabase/migrations/001_init.sql para crear la fila inicial de la Guerciotti Greto."
          />
        </Card>
      </div>
    );
  }

  const lubeThreshold = data.gravelSinceClean ? 150 : 250;
  const kmSinceLube = bike.km_since_lube;
  const lubeTone: Tone =
    kmSinceLube >= lubeThreshold
      ? "red"
      : kmSinceLube >= 120
        ? "yellow"
        : "green";
  const lubeLabel =
    lubeTone === "red"
      ? "Cambio necesario"
      : lubeTone === "yellow"
        ? "Aviso"
        : "Al día";
  const lubeRemaining = Math.max(0, lubeThreshold - kmSinceLube);

  const chainKm = bike.chain_km_total;
  const chainTone: Tone =
    chainKm >= 2000 ? "red" : chainKm >= 1500 ? "yellow" : "green";
  const chainLabel =
    chainTone === "red"
      ? "Revisión vencida"
      : chainTone === "yellow"
        ? "Revisar pronto"
        : "Al día";
  const chainRemaining = Math.max(0, 2000 - chainKm);

  const presets = bike.pressure_presets ?? FALLBACK_PRESETS;

  return (
    <div className="space-y-5 lg:space-y-6">
      <PageHeader
        eyebrow="GUERCIOTTI GRETO"
        title="Garaje"
        subtitle="Mantenimiento de cadena, engrase y presiones."
      >
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            data.gravelSinceClean
              ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
              : "border-lime-400/20 bg-lime-400/10 text-lime-300",
          )}
        >
          <Route className="size-3" />
          {data.gravelSinceClean ? "Gravel detectado" : "Solo asfalto"}
        </span>
      </PageHeader>

      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-lime-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
              <Bike className="size-7" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
                {bike.bike_name}
              </p>
              <p className="mt-1 text-3xl font-semibold tabular tracking-tight text-zinc-50">
                {decimalFormatter.format(bike.total_km)}
                <span className="ml-1.5 text-sm font-normal text-zinc-500">
                  km totales
                </span>
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {bike.lube_type} · Última limpieza:{" "}
                {bike.last_cleaned_at
                  ? formatDateTime(bike.last_cleaned_at)
                  : "sin registrar"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                Desde engrase
              </p>
              <p className="mt-1 text-sm font-semibold tabular text-zinc-200">
                {decimalFormatter.format(kmSinceLube)} km
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                Cadena
              </p>
              <p className="mt-1 text-sm font-semibold tabular text-zinc-200">
                {integerFormatter.format(chainKm)} km
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Droplets className="size-4 text-lime-300" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Limpieza + engrase
              </h2>
            </div>
            <StatusBadge label={lubeLabel} tone={lubeTone} />
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-3xl font-semibold tabular tracking-tight text-zinc-50">
                {decimalFormatter.format(kmSinceLube)}
                <span className="ml-1.5 text-sm font-normal text-zinc-500">
                  km
                </span>
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                desde el último engrase
              </p>
            </div>
            <p className="text-right text-[11px] leading-5 text-zinc-500">
              Límite
              <br />
              <span className={cn("text-sm font-semibold", TONES[lubeTone].text)}>
                {lubeThreshold} km
              </span>
            </p>
          </div>

          <ProgressBar
            className="mt-4 h-2.5"
            value={kmSinceLube}
            max={lubeThreshold}
            barClassName={TONES[lubeTone].bar}
          />
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-600">
            <span>0</span>
            <span>120 km · aviso</span>
            <span>{lubeThreshold} km</span>
          </div>

          <p className="mt-3 text-xs leading-5 text-zinc-400">
            {lubeTone === "red"
              ? `Toca limpiar y engrasar: ${decimalFormatter.format(
                  kmSinceLube - lubeThreshold,
                )} km por encima del límite.`
              : `Faltan ${decimalFormatter.format(
                  lubeRemaining,
                )} km para el límite (${
                  data.gravelSinceClean
                    ? "150 km por gravel"
                    : "250 km solo asfalto"
                }).`}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-600">
            Alerta amarilla a los 120 km; roja a los 150 km si hubo gravel o
            250 km solo asfalto.
          </p>

          <CleanButton lubeType={bike.lube_type} />
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link2 className="size-4 text-amber-300" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Desgaste de cadena
              </h2>
            </div>
            <StatusBadge label={chainLabel} tone={chainTone} />
          </div>

          <div className="mt-4">
            <p className="text-3xl font-semibold tabular tracking-tight text-zinc-50">
              {integerFormatter.format(chainKm)}
              <span className="ml-1.5 text-sm font-normal text-zinc-500">
                km
              </span>
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              kilometraje acumulado de la cadena
            </p>
          </div>

          <ProgressBar
            className="mt-4 h-2.5"
            value={chainKm}
            max={2000}
            barClassName={TONES[chainTone].bar}
          />
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-600">
            <span>0</span>
            <span>1.500 km · revisar</span>
            <span>2.000 km</span>
          </div>

          <p className="mt-3 text-xs leading-5 text-zinc-400">
            Revisa con galga entre 1.500 y 2.000 km. El engrase no reinicia el
            desgaste de la cadena.
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {chainTone === "red"
              ? "Revisión vencida: comprueba la cadena con la galga cuanto antes."
              : `Faltan ${integerFormatter.format(
                  chainRemaining,
                )} km para la revisión a 2.000 km.`}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="size-4 text-sky-300" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Presiones de referencia
              </h2>
            </div>
            <span className="text-[10px] uppercase tracking-wide text-zinc-600">
              bar
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { key: "road", title: "Asfalto", values: presets.road },
              { key: "gravel", title: "Gravel", values: presets.gravel },
            ].map((preset) => (
              <div
                key={preset.key}
                className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-zinc-300">
                    {preset.title}
                  </p>
                  <span className="size-1.5 rounded-full bg-lime-400/70" />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                      Delantera
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular text-zinc-100">
                      {decimalFormatter.format(preset.values.front)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-zinc-600">
                      Trasera
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular text-zinc-100">
                      {decimalFormatter.format(preset.values.rear)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] leading-5 text-zinc-600">
            Ajusta ±0,1 bar según peso y terreno. Revisa antes de cada salida
            larga.
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Route className="size-4 text-zinc-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Salidas desde la última limpieza
              </h2>
            </div>
            <span className="text-[11px] text-zinc-500">
              {data.recentRides.length}
            </span>
          </div>

          {data.recentRides.length === 0 ? (
            <p className="mt-3 text-xs leading-5 text-zinc-500">
              Sin salidas desde la última limpieza.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-white/[0.04]">
              {data.recentRides.slice(0, 6).map((ride) => (
                <div
                  key={ride.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
                      <Bike className="size-3.5 text-lime-300" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs text-zinc-200">
                        {formatDateTime(ride.date)}
                      </p>
                      <p className="mt-0.5">
                        <span
                          className={cn(
                            "inline-block rounded-full border px-1.5 py-0.5 text-[10px]",
                            terrainClass(ride.terrain),
                          )}
                        >
                          {terrainLabel(ride.terrain)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-xs tabular text-zinc-400">
                    {decimalFormatter.format(ride.distance_km ?? 0)} km
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
