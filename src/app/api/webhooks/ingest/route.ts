import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAiProviderLabel } from "@/lib/ai";
import { runAnalysis } from "@/lib/analysis";
import { todayISO } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import {
  asRecord,
  isIsoDate,
  jsonError,
  toInteger,
  toNumber,
  toText,
  type JsonRecord,
} from "@/lib/http";
import { createAdminSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BEARER_PREFIX = "Bearer ";

function isAuthorized(request: Request): boolean {
  const secret = process.env.WEBHOOK_SECRET;
  const header = request.headers.get("authorization");

  if (!secret || !header || !header.startsWith(BEARER_PREFIX)) {
    return false;
  }

  const provided = Buffer.from(header.slice(BEARER_PREFIX.length), "utf8");
  const expected = Buffer.from(secret, "utf8");

  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}

async function handleMorningHealth(
  admin: SupabaseClient,
  body: JsonRecord,
): Promise<NextResponse> {
  const date = isIsoDate(body.date) ? body.date : todayISO();
  const restingHr = toInteger(body.resting_hr);
  const hrvMs = toInteger(body.hrv_ms);
  const sleepHours = toNumber(body.sleep_hours);

  if (restingHr === null && hrvMs === null && sleepHours === null) {
    return jsonError(
      "Payload inválido: envía al menos resting_hr, hrv_ms o sleep_hours.",
      400,
    );
  }

  const fields: Record<string, unknown> = { date };
  if (restingHr !== null) fields.resting_hr = restingHr;
  if (hrvMs !== null) fields.hrv_ms = hrvMs;
  if (sleepHours !== null) fields.sleep_hours = sleepHours;

  const { data: health, error } = await admin
    .from("daily_health")
    .upsert(fields, { onConflict: "date" })
    .select()
    .single();

  if (error) {
    throw new Error(`No se pudo guardar daily_health: ${error.message}`);
  }

  let analysis = null;
  let warning: string | null = null;

  try {
    const result = await runAnalysis(admin, date);
    analysis = result.analysis;
  } catch (error) {
    warning = `Salud guardada, pero falló el análisis IA: ${getErrorMessage(error)}`;
  }

  return NextResponse.json({
    ok: true,
    event: "morning_health",
    health,
    analysis,
    provider: getAiProviderLabel(),
    warning,
  });
}

async function handleWorkout(
  admin: SupabaseClient,
  body: JsonRecord,
): Promise<NextResponse> {
  const type =
    body.type === "cycling"
      ? "cycling"
      : body.type === "strength"
        ? "strength"
        : null;

  if (!type) {
    return jsonError(
      "Payload inválido: type debe ser 'cycling' o 'strength'.",
      400,
    );
  }

  const source =
    body.source === "strava" || body.source === "manual"
      ? body.source
      : "apple_watch";

  const parsedDate =
    typeof body.date === "string" ? new Date(body.date) : new Date();
  const date = Number.isNaN(parsedDate.getTime())
    ? new Date().toISOString()
    : parsedDate.toISOString();

  const durationMin = Math.max(toInteger(body.duration_min) ?? 0, 0);
  const activeKcal = Math.max(toInteger(body.active_kcal) ?? 0, 0);
  const distanceKm = toNumber(body.distance_km);
  const elevationM = toInteger(body.elevation_m);
  const avgHr = toInteger(body.avg_hr);
  const maxHr = toInteger(body.max_hr);
  const terrain =
    body.terrain === "road" ||
    body.terrain === "gravel" ||
    body.terrain === "indoor"
      ? body.terrain
      : null;

  const { data: workout, error } = await admin
    .from("workouts")
    .insert({
      date,
      type,
      source,
      duration_min: durationMin,
      active_kcal: activeKcal,
      distance_km: distanceKm,
      elevation_m: elevationM,
      avg_hr: avgHr,
      max_hr: maxHr,
      terrain,
      notes: toText(body.notes, 1000),
    })
    .select()
    .single();

  if (error) {
    throw new Error(`No se pudo guardar el entreno: ${error.message}`);
  }

  let bike = null;
  let warning: string | null = null;

  if (type === "cycling" && distanceKm !== null && distanceKm > 0) {
    const { error: rpcError } = await admin.rpc("add_bike_distance", {
      p_km: distanceKm,
    });

    if (rpcError) {
      warning = `Salida guardada, pero no se pudieron sumar los km a la bici: ${rpcError.message}`;
    }

    const { data: bikeRow } = await admin
      .from("bike_maintenance")
      .select("*")
      .limit(1)
      .maybeSingle();

    bike = bikeRow ?? null;
  }

  return NextResponse.json({
    ok: true,
    event: "workout",
    workout,
    bike,
    warning,
  });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return jsonError("No autorizado.", 401);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("JSON inválido.", 400);
  }

  const body = asRecord(payload);
  if (!body) {
    return jsonError("El payload debe ser un objeto JSON.", 400);
  }

  try {
    const admin = createAdminSupabase();

    switch (body.event) {
      case "morning_health":
        return await handleMorningHealth(admin, body);
      case "workout":
        return await handleWorkout(admin, body);
      default:
        return jsonError(
          "Evento no soportado: usa 'morning_health' o 'workout'.",
          400,
        );
    }
  } catch (error) {
    return jsonError(getErrorMessage(error), 500);
  }
}
