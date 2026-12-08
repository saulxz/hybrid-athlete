"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  appDateOf,
  formatDateTime,
  formatLongDate,
  formatShortDate,
  todayISO,
} from "@/lib/dates";
import type { Terrain, TodayData } from "@/lib/types";

function terrainLabel(terrain: Terrain | null): string {
  if (terrain === "road") return "Asfalto";
  if (terrain === "gravel") return "Gravel";
  if (terrain === "indoor") return "Rodillo";
  return "—";
}

function buildMarkdown(data: TodayData): string {
  const date = data.today?.date ?? todayISO();
  const lines: string[] = [
    `# Contexto Hybrid Athlete — ${formatLongDate(date)}`,
    "",
    "## Salud (últimos 7 días)",
    "| Fecha | RHR (lpm) | HRV (ms) | Sueño (h) | Cuádriceps | Estado |",
    "| --- | --- | --- | --- | --- | --- |",
  ];

  if (data.last7.length === 0) {
    lines.push("| Sin datos | — | — | — | — | — |");
  } else {
    data.last7.forEach((row) => {
      lines.push(
        `| ${row.date} | ${row.resting_hr ?? "—"} | ${row.hrv_ms ?? "—"} | ${
          row.sleep_hours ?? "—"
        } | ${row.quad_soreness ?? "—"} | ${row.readiness_status ?? "—"} |`,
      );
    });
  }

  lines.push("", "## Entrenos (últimos 7 días)");
  if (data.workouts7.length === 0) {
    lines.push("Sin entrenos registrados.");
  } else {
    data.workouts7.forEach((workout) => {
      lines.push(
        `- ${formatShortDate(appDateOf(workout.date))} · ${
          workout.type === "cycling" ? "Ciclismo" : "Fuerza"
        } · ${workout.duration_min} min · ${
          workout.distance_km ?? 0
        } km · ${workout.active_kcal} kcal · FC ${
          workout.avg_hr ?? "—"
        }/${workout.max_hr ?? "—"} · ${terrainLabel(workout.terrain)}`,
      );
    });
  }

  lines.push("", "## Análisis IA");
  const analysis = data.latestAnalysis?.analysis;
  if (analysis) {
    lines.push(
      `- Fecha: ${data.latestAnalysis?.date ?? date}`,
      `- Estado: ${analysis.status}`,
      `- Titular: ${analysis.headline}`,
      `- Bici: ${analysis.cycling_advice}`,
      `- Fuerza: ${analysis.gym_advice}`,
      `- Nutrición: ${analysis.nutrition_note}`,
    );
  } else {
    lines.push("Sin análisis reciente.");
  }

  lines.push("", "## Bici (Guerciotti Greto)");
  if (data.bike) {
    lines.push(
      `- Total: ${data.bike.total_km} km · Desde engrase: ${data.bike.km_since_lube} km · Cadena: ${data.bike.chain_km_total} km`,
      `- Lubricante: ${data.bike.lube_type} · Última limpieza: ${
        data.bike.last_cleaned_at
          ? formatDateTime(data.bike.last_cleaned_at)
          : "sin registrar"
      }`,
    );
  } else {
    lines.push("Sin datos de mantenimiento.");
  }

  return lines.join("\n");
}

export function CopyContextButton({ data }: { data: TodayData }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyContext() {
    setError(null);

    try {
      if (!navigator.clipboard) {
        throw new Error("El portapapeles no está disponible en este navegador.");
      }

      await navigator.clipboard.writeText(buildMarkdown(data));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (copyError) {
      setError(
        copyError instanceof Error
          ? copyError.message
          : "No se pudo copiar el contexto.",
      );
    }
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <button
        type="button"
        onClick={copyContext}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-lime-400/30 hover:text-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/40"
      >
        {copied ? (
          <Check className="size-4 text-lime-400" />
        ) : (
          <Copy className="size-4" />
        )}
        {copied ? "Copiado" : "Copiar contexto"}
      </button>
      {error ? (
        <span role="alert" className="max-w-56 text-[10px] leading-4 text-rose-300">
          {error}
        </span>
      ) : null}
    </div>
  );
}
