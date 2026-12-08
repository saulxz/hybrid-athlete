"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import type { ExerciseTemplate } from "@/lib/training";
import type { StrengthLog } from "@/lib/types";

interface SetDraft {
  weight: string;
  reps: string;
  rir: string;
}

type DraftMap = Record<string, SetDraft>;

function draftKey(exerciseName: string, setNumber: number): string {
  return `${exerciseName}::${setNumber}`;
}

function buildInitialDrafts(
  exercises: ExerciseTemplate[],
  initialLogs: StrengthLog[],
  lowerRir: number,
  upperRir: number,
): DraftMap {
  const logsByKey = new Map(
    initialLogs.map((log) => [
      draftKey(log.exercise_name, log.set_number),
      log,
    ]),
  );
  const drafts: DraftMap = {};

  for (const exercise of exercises) {
    const targetRir = exercise.group === "lower" ? lowerRir : upperRir;

    for (let setNumber = 1; setNumber <= exercise.sets; setNumber += 1) {
      const key = draftKey(exercise.name, setNumber);
      const existing = logsByKey.get(key);

      drafts[key] = existing
        ? {
            weight: String(existing.weight_kg),
            reps: String(existing.reps),
            rir: String(existing.rir),
          }
        : {
            weight: "",
            reps: "8",
            rir: String(targetRir),
          };
    }
  }

  return drafts;
}

function buildInitialSaved(
  initialLogs: StrengthLog[],
): Record<string, StrengthLog> {
  const saved: Record<string, StrengthLog> = {};

  for (const log of initialLogs) {
    saved[draftKey(log.exercise_name, log.set_number)] = log;
  }

  return saved;
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function playBeep() {
  try {
    if (typeof AudioContext === "undefined") return;

    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + 0.45,
    );

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.5);
    oscillator.onended = () => {
      context.close().catch((closeError: unknown) => {
        console.warn("No se pudo cerrar el audio", closeError);
      });
    };
  } catch (error) {
    console.warn("Audio no disponible", error);
  }
}

const inputClass =
  "h-10 w-full rounded-lg border border-white/10 bg-zinc-950/60 px-2.5 text-sm tabular text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-lime-400/50 focus:ring-2 focus:ring-lime-400/10";

export function GymSession({
  exercises,
  initialLogs,
  initialWorkoutId,
  lowerRir,
  upperRir,
}: {
  exercises: ExerciseTemplate[];
  initialLogs: StrengthLog[];
  initialWorkoutId: string | null;
  lowerRir: number;
  upperRir: number;
}) {
  const [drafts, setDrafts] = useState<DraftMap>(() =>
    buildInitialDrafts(exercises, initialLogs, lowerRir, upperRir),
  );
  const [savedLogs, setSavedLogs] = useState<Record<string, StrengthLog>>(
    () => buildInitialSaved(initialLogs),
  );
  const [workoutId, setWorkoutId] = useState<string | null>(
    initialWorkoutId,
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [duration, setDuration] = useState(90);
  const [remaining, setRemaining] = useState(90);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!running) return;

    const timeout = window.setTimeout(() => {
      if (remaining <= 1) {
        setRemaining(0);
        setRunning(false);
        setFinished(true);
        playBeep();
        return;
      }

      setRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [remaining, running]);

  function chooseDuration(seconds: number) {
    setDuration(seconds);
    setRemaining(seconds);
    setRunning(false);
    setFinished(false);
  }

  function startTimer() {
    setRemaining(duration);
    setRunning(true);
    setFinished(false);
  }

  function toggleTimer() {
    if (running) {
      setRunning(false);
      return;
    }

    if (remaining === 0) {
      setRemaining(duration);
      setFinished(false);
      setRunning(true);
      return;
    }

    setFinished(false);
    setRunning(true);
  }

  function resetTimer() {
    setRemaining(duration);
    setRunning(false);
    setFinished(false);
  }

  function updateDraft(
    key: string,
    field: keyof SetDraft,
    value: string,
  ) {
    setDrafts((current) => ({
      ...current,
      [key]: { ...current[key], [field]: value },
    }));
  }

  async function saveSet(
    exercise: ExerciseTemplate,
    setNumber: number,
  ) {
    const key = draftKey(exercise.name, setNumber);
    const draft = drafts[key];

    if (!draft) return;

    const weight = Number.parseFloat(draft.weight.replace(",", "."));
    const reps = Number.parseInt(draft.reps, 10);
    const rir = Number.parseInt(draft.rir, 10);

    if (!Number.isFinite(weight) || weight < 0) {
      setError("Introduce un peso válido.");
      return;
    }
    if (!Number.isFinite(reps) || reps < 1 || reps > 100) {
      setError("Las repeticiones deben estar entre 1 y 100.");
      return;
    }
    if (!Number.isFinite(rir) || rir < 0 || rir > 5) {
      setError("El RIR debe estar entre 0 y 5.");
      return;
    }

    setSavingKey(key);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/strength/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workout_id: workoutId ?? undefined,
          exercise_name: exercise.name,
          set_number: setNumber,
          weight_kg: weight,
          reps,
          rir,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        workout_id?: string;
        log?: StrengthLog;
      } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "No se pudo guardar la serie.");
      }

      if (payload?.workout_id) {
        setWorkoutId(payload.workout_id);
      }
      if (payload?.log) {
        setSavedLogs((current) => ({ ...current, [key]: payload.log as StrengthLog }));
      }

      setMessage(`${exercise.name} · serie ${setNumber} guardada`);
      startTimer();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar la serie.",
      );
    } finally {
      setSavingKey(null);
    }
  }

  const timerLabel = running
    ? "Pausar"
    : remaining === 0 || finished
      ? "Iniciar"
      : remaining < duration
        ? "Continuar"
        : "Iniciar";

  return (
    <div className="space-y-3">
      <Card className="border-lime-400/10 bg-gradient-to-br from-zinc-900/70 to-zinc-950/60">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Timer className="size-4 text-lime-300" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Temporizador de descanso
              </h2>
              <p className="text-[11px] text-zinc-500">
                Arranca al guardar una serie
              </p>
            </div>
          </div>

          <div className="flex rounded-lg border border-white/10 bg-zinc-950/60 p-0.5">
            {[90, 120].map((seconds) => (
              <button
                key={seconds}
                type="button"
                onClick={() => chooseDuration(seconds)}
                aria-pressed={duration === seconds}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  duration === seconds
                    ? "bg-lime-400 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200",
                )}
              >
                {seconds}s
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-4">
          <p
            aria-live="polite"
            className={cn(
              "font-mono text-5xl font-semibold tabular tracking-tight",
              finished
                ? "text-lime-300"
                : running
                  ? "text-zinc-50"
                  : "text-zinc-300",
            )}
          >
            {formatClock(remaining)}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTimer}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-lime-400 px-3 text-xs font-semibold text-zinc-950 transition hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50"
            >
              {running ? (
                <Pause className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
              {timerLabel}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              aria-label="Reiniciar temporizador"
              className="flex size-10 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition hover:border-white/20 hover:text-zinc-200"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        </div>

        {finished ? (
          <p role="status" className="mt-2 text-xs text-lime-300">
            Descanso completado · a por la siguiente serie.
          </p>
        ) : null}
      </Card>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs leading-5 text-rose-300"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p
          role="status"
          className="rounded-xl border border-lime-400/20 bg-lime-400/10 px-3 py-2 text-xs text-lime-300"
        >
          {message}
        </p>
      ) : null}

      {exercises.map((exercise) => {
        const targetRir = exercise.group === "lower" ? lowerRir : upperRir;

        return (
          <Card key={exercise.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  {exercise.name}
                </h3>
                <p className="text-[11px] text-zinc-500">{exercise.target}</p>
              </div>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
                  exercise.group === "lower"
                    ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
                    : "border-sky-400/20 bg-sky-400/10 text-sky-300",
                )}
              >
                {exercise.group === "lower" ? "Tren inferior" : "Tren superior"}{" "}
                · RIR {targetRir}
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {Array.from(
                { length: exercise.sets },
                (_, index) => index + 1,
              ).map((setNumber) => {
                const key = draftKey(exercise.name, setNumber);
                const draft = drafts[key];
                const saved = savedLogs[key];
                const isSaving = savingKey === key;

                return (
                  <div
                    key={key}
                    className={cn(
                      "rounded-xl border p-3 transition-colors",
                      saved
                        ? "border-lime-400/20 bg-lime-400/[0.04]"
                        : "border-white/[0.06] bg-zinc-950/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                        Serie {setNumber}
                      </span>
                      {saved ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-lime-300">
                          <Check className="size-3" />
                          Registrada
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-600">
                          RIR objetivo {targetRir}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 grid grid-cols-[1.1fr_0.9fr_0.8fr_auto] items-end gap-2">
                      <label className="min-w-0">
                        <span className="mb-1 block text-[10px] text-zinc-500">
                          Peso (kg)
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.5"
                          value={draft?.weight ?? ""}
                          onChange={(event) =>
                            updateDraft(key, "weight", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>

                      <label className="min-w-0">
                        <span className="mb-1 block text-[10px] text-zinc-500">
                          Reps
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={100}
                          value={draft?.reps ?? ""}
                          onChange={(event) =>
                            updateDraft(key, "reps", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>

                      <label className="min-w-0">
                        <span className="mb-1 block text-[10px] text-zinc-500">
                          RIR
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={5}
                          value={draft?.rir ?? ""}
                          onChange={(event) =>
                            updateDraft(key, "rir", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => saveSet(exercise, setNumber)}
                        disabled={isSaving}
                        aria-label={`Guardar ${exercise.name} serie ${setNumber}`}
                        className="flex size-10 items-center justify-center rounded-lg bg-lime-400 text-zinc-950 transition hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50 disabled:opacity-60"
                      >
                        {isSaving ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Check className="size-4" strokeWidth={2.5} />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
