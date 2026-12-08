import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeTrainingContext } from "@/lib/ai";
import { shiftISO, todayISO } from "@/lib/dates";
import type { AiAnalysis } from "@/lib/types";

export interface AnalysisResult {
  analysis: AiAnalysis;
  date: string;
}

/**
 * Construye el contexto de los últimos 14 días, pide el veredicto a la IA
 * y lo persiste en daily_health (upsert por fecha).
 */
export async function runAnalysis(
  supabase: SupabaseClient,
  date: string = todayISO(),
): Promise<AnalysisResult> {
  const since = shiftISO(date, -13);

  const [healthRes, workoutsRes, bikeRes] = await Promise.all([
    supabase
      .from("daily_health")
      .select("*")
      .gte("date", since)
      .lte("date", date)
      .order("date", { ascending: true }),
    supabase
      .from("workouts")
      .select("*")
      .gte("date", `${since}T00:00:00.000Z`)
      .order("date", { ascending: true }),
    supabase.from("bike_maintenance").select("*").limit(1).maybeSingle(),
  ]);

  if (healthRes.error) {
    throw new Error(`Error leyendo daily_health: ${healthRes.error.message}`);
  }
  if (workoutsRes.error) {
    throw new Error(`Error leyendo workouts: ${workoutsRes.error.message}`);
  }
  if (bikeRes.error) {
    throw new Error(
      `Error leyendo bike_maintenance: ${bikeRes.error.message}`,
    );
  }

  const health = (healthRes.data ?? []).map((row) => ({
    date: row.date,
    resting_hr: row.resting_hr,
    hrv_ms: row.hrv_ms,
    sleep_hours: row.sleep_hours,
    quad_soreness: row.quad_soreness,
    readiness_status: row.readiness_status,
  }));

  const workouts = (workoutsRes.data ?? []).map((row) => ({
    date: row.date,
    type: row.type,
    source: row.source,
    duration_min: row.duration_min,
    active_kcal: row.active_kcal,
    distance_km: row.distance_km,
    elevation_m: row.elevation_m,
    avg_hr: row.avg_hr,
    max_hr: row.max_hr,
    terrain: row.terrain,
    notes: row.notes,
  }));

  const bike = bikeRes.data
    ? {
        bike_name: bikeRes.data.bike_name,
        total_km: bikeRes.data.total_km,
        km_since_lube: bikeRes.data.km_since_lube,
        chain_km_total: bikeRes.data.chain_km_total,
        lube_type: bikeRes.data.lube_type,
        last_cleaned_at: bikeRes.data.last_cleaned_at,
      }
    : null;

  const context = [
    `Fecha de hoy: ${date} (Europe/Madrid).`,
    "Datos del atleta de los últimos 14 días (JSON):",
    JSON.stringify(
      { daily_health: health, workouts, bike_maintenance: bike },
      null,
      2,
    ),
    "Genera el veredicto de hoy. Devuelve exclusivamente el JSON con los campos status, headline, cycling_advice, gym_advice y nutrition_note. Aplica las reglas fisiológicas y sé breve, concreto y directo.",
  ].join("\n\n");

  const analysis = await analyzeTrainingContext(context);

  const { error: saveError } = await supabase.from("daily_health").upsert(
    {
      date,
      readiness_status: analysis.status,
      ai_analysis: analysis,
    },
    { onConflict: "date" },
  );

  if (saveError) {
    throw new Error(
      `No se pudo guardar el análisis en daily_health: ${saveError.message}`,
    );
  }

  return { analysis, date };
}
