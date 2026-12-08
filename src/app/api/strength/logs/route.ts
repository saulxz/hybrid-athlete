import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appDateOf, todayISO } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import {
  asRecord,
  isUuid,
  jsonError,
  requireApiUser,
  toInteger,
  toNumber,
  toText,
} from "@/lib/http";

export const dynamic = "force-dynamic";

async function resolveWorkoutId(
  supabase: SupabaseClient,
  requestedWorkoutId: unknown,
): Promise<string> {
  if (isUuid(requestedWorkoutId)) {
    return requestedWorkoutId;
  }

  const today = todayISO();

  const { data: recent, error } = await supabase
    .from("workouts")
    .select("id, date")
    .eq("type", "strength")
    .order("date", { ascending: false })
    .limit(6);

  if (error) {
    throw new Error(`No se pudieron leer las sesiones: ${error.message}`);
  }

  const existing = (recent ?? []).find(
    (row) => appDateOf(String(row.date)) === today,
  );

  if (existing) {
    return String(existing.id);
  }

  const { data: created, error: createError } = await supabase
    .from("workouts")
    .insert({
      date: new Date().toISOString(),
      type: "strength",
      source: "manual",
      duration_min: 0,
      active_kcal: 0,
    })
    .select("id")
    .single();

  if (createError || !created) {
    throw new Error(
      `No se pudo crear la sesión de fuerza: ${createError?.message ?? "sin datos"}`,
    );
  }

  return String(created.id);
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("JSON inválido.", 400);
  }

  const body = asRecord(payload);
  if (!body) return jsonError("Payload inválido.", 400);

  const exerciseName = toText(body.exercise_name, 80);
  const setNumber = toInteger(body.set_number);
  const weightKg = toNumber(body.weight_kg) ?? 0;
  const reps = toInteger(body.reps);
  const rir = toInteger(body.rir);

  if (!exerciseName) {
    return jsonError("exercise_name es obligatorio.", 400);
  }
  if (setNumber === null || setNumber < 1 || setNumber > 10) {
    return jsonError("set_number debe estar entre 1 y 10.", 400);
  }
  if (weightKg < 0 || weightKg > 1000) {
    return jsonError("weight_kg fuera de rango.", 400);
  }
  if (reps === null || reps < 1 || reps > 100) {
    return jsonError("reps debe estar entre 1 y 100.", 400);
  }
  if (rir === null || rir < 0 || rir > 5) {
    return jsonError("rir debe estar entre 0 y 5.", 400);
  }

  try {
    const workoutId = await resolveWorkoutId(
      auth.supabase,
      body.workout_id,
    );

    const { data: log, error } = await auth.supabase
      .from("strength_logs")
      .upsert(
        {
          workout_id: workoutId,
          exercise_name: exerciseName,
          set_number: setNumber,
          weight_kg: weightKg,
          reps,
          rir,
        },
        {
          onConflict: "workout_id,exercise_name,set_number",
        },
      )
      .select()
      .single();

    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({
      ok: true,
      workout_id: workoutId,
      log,
    });
  } catch (error) {
    return jsonError(getErrorMessage(error), 500);
  }
}
