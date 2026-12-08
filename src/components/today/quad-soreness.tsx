"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, Footprints } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";

const SCALE = [1, 2, 3, 4, 5];

function helperCopy(quad: number | null): string {
  if (quad === null) return "Registra cómo notas los cuádriceps hoy.";
  if (quad <= 2) return "Fresco: puedes asumir la sesión prevista.";
  if (quad === 3)
    return "Carga moderada: tren inferior a RIR 2 y sin cardio post-pesas.";
  return "Muy cargado: prioriza recuperar antes de exprimir el tren inferior.";
}

export function QuadSoreness({
  initialQuad,
  aiLabel,
}: {
  initialQuad: number | null;
  aiLabel: string;
}) {
  const router = useRouter();
  const [quad, setQuad] = useState<number | null>(initialQuad);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function selectQuad(value: number) {
    const previous = quad;
    setQuad(value);
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/health/quad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quad_soreness: value }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "No se pudo guardar la pesadez.");
      }

      setMessage("Pesadez guardada.");
      router.refresh();
    } catch (saveError) {
      setQuad(previous);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar la pesadez.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function analyze() {
    setAnalyzing(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/ai/analyze", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "No se pudo recalcular el análisis.");
      }

      setMessage("Análisis actualizado.");
      router.refresh();
    } catch (analyzeError) {
      setError(
        analyzeError instanceof Error
          ? analyzeError.message
          : "No se pudo recalcular el análisis.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  const busy = saving || analyzing;

  return (
    <Card>
      <div className="flex items-center gap-2">
        <Footprints className="size-4 text-amber-300" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Pesadez de cuádriceps
        </h2>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-2">
        {SCALE.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => selectQuad(value)}
            disabled={saving}
            aria-pressed={quad === value}
            aria-label={`Pesadez ${value} de 5`}
            className={cn(
              "flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60",
              quad === value
                ? "border-lime-400/60 bg-lime-400/15 text-lime-300"
                : "border-white/10 bg-zinc-950/50 text-zinc-400 hover:border-white/20 hover:text-zinc-200",
            )}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="mt-2 flex justify-between text-[10px] uppercase tracking-wide text-zinc-600">
        <span>Fresco</span>
        <span>Muy cargado</span>
      </div>

      <p className="mt-3 text-xs leading-5 text-zinc-400">
        {helperCopy(quad)}
      </p>

      {error ? (
        <p role="alert" className="mt-2 text-xs leading-5 text-rose-300">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 text-xs text-lime-300">
          {message}
        </p>
      ) : null}

      <button
        type="button"
        onClick={analyze}
        disabled={busy}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {analyzing ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Sparkles className="size-4" />
        )}
        {analyzing ? "Analizando…" : "Recalcular análisis IA"}
      </button>

      <p className="mt-2 text-center text-[11px] leading-5 text-zinc-600">
        Motor IA: {aiLabel}. Usa los últimos 14 días de salud, entrenos y bici.
      </p>
    </Card>
  );
}
