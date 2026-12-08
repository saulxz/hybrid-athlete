"use client";

import { useMemo, useState } from "react";
import { Activity, Droplets, Flame } from "lucide-react";
import { Card } from "@/components/ui/card";

const integerFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
});

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function HydrationCalculator() {
  const [minutes, setMinutes] = useState(120);
  const [temperature, setTemperature] = useState(22);

  const result = useMemo(() => {
    const hours = minutes / 60;
    const fluidsPerHour = Math.round(
      clamp(500 + (temperature - 20) * 25, 400, 1000),
    );
    const totalFluid =
      Math.round((fluidsPerHour * hours) / 50) * 50;
    const carbsPerHour = minutes >= 150 ? 80 : 60;
    const totalCarbs = Math.round(carbsPerHour * hours);
    const sodiumPerHour = Math.round(
      clamp(400 + Math.max(0, temperature - 20) * 30, 400, 900),
    );

    return {
      fluidsPerHour,
      totalFluid,
      carbsPerHour,
      totalCarbs,
      sodiumPerHour,
    };
  }, [minutes, temperature]);

  return (
    <Card>
      <div className="flex items-center gap-2">
        <Droplets className="size-4 text-sky-300" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Hidratación y combustible
        </h2>
      </div>
      <p className="mt-1 text-[11px] leading-5 text-zinc-500">
        Estimación para una salida en bici según duración y temperatura.
      </p>

      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="flex items-center justify-between text-xs text-zinc-400">
            <span>Duración estimada</span>
            <span className="font-medium tabular text-zinc-200">
              {formatDuration(minutes)}
            </span>
          </span>
          <input
            type="range"
            min={60}
            max={360}
            step={15}
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
            aria-label="Duración estimada en minutos"
            className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-lime-400"
          />
          <span className="mt-1 flex justify-between text-[10px] text-zinc-600">
            <span>1 h</span>
            <span>6 h</span>
          </span>
        </label>

        <label className="block">
          <span className="flex items-center justify-between text-xs text-zinc-400">
            <span>Temperatura</span>
            <span className="font-medium tabular text-zinc-200">
              {temperature} °C
            </span>
          </span>
          <input
            type="range"
            min={5}
            max={38}
            step={1}
            value={temperature}
            onChange={(event) =>
              setTemperature(Number(event.target.value))
            }
            aria-label="Temperatura en grados Celsius"
            className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-lime-400"
          />
          <span className="mt-1 flex justify-between text-[10px] text-zinc-600">
            <span>5 °C</span>
            <span>38 °C</span>
          </span>
        </label>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2" aria-live="polite">
        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
          <Droplets className="size-3.5 text-sky-300" />
          <p className="mt-2 text-base font-semibold tabular text-zinc-100">
            {integerFormatter.format(result.totalFluid)}
            <span className="ml-1 text-[10px] font-normal text-zinc-500">
              ml
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500">
            {integerFormatter.format(result.fluidsPerHour)} ml/h
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
          <Flame className="size-3.5 text-amber-300" />
          <p className="mt-2 text-base font-semibold tabular text-zinc-100">
            {integerFormatter.format(result.totalCarbs)}
            <span className="ml-1 text-[10px] font-normal text-zinc-500">
              g
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500">
            {result.carbsPerHour} g/h
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
          <Activity className="size-3.5 text-lime-300" />
          <p className="mt-2 text-base font-semibold tabular text-zinc-100">
            {integerFormatter.format(result.sodiumPerHour)}
            <span className="ml-1 text-[10px] font-normal text-zinc-500">
              mg
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500">sodio/h</p>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-5 text-zinc-500">
        Si la salida supera 600 kcal activas, prioriza recarga de glucógeno y
        sodio al terminar.
      </p>
    </Card>
  );
}
