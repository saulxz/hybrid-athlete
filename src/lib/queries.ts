import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase/server";
import { appDateOf, shiftISO, todayISO, workoutsSinceISO } from "@/lib/dates";
import type {
  AiAnalysis,
  BikeMaintenance,
  CyclingData,
  DailyHealth,
  EfficiencyPoint,
  GarageData,
  GymData,
  PressurePresets,
  ReadinessStatus,
  StrengthLog,
  StrengthSession,
  TodayData,
  WeeklyBucket,
  Workout,
} from "@/lib/types";

const DEFAULT_PRESETS: PressurePresets = {
  road: { front: 3.4, rear: 3.6 },
  gravel: { front: 2.6, rear: 2.8 },
};

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function mapHealth(row: Record<string, unknown>): DailyHealth {
  return {
    id: String(row.id),
    date: String(row.date).slice(0, 10),
    resting_hr: row.resting_hr == null ? null : Number(row.resting_hr),
    hrv_ms: row.hrv_ms == null ? null : Number(row.hrv_ms),
    sleep_hours: row.sleep_hours == null ? null : Number(row.sleep_hours),
    quad_soreness:
      row.quad_soreness == null ? null : Number(row.quad_soreness),
    readiness_status:
      (row.readiness_status as ReadinessStatus | null) ?? null,
    ai_analysis: (row.ai_analysis as AiAnalysis | null) ?? null,
    created_at: String(row.created_at ?? ""),
  };
}

function mapWorkout(row: Record<string, unknown>): Workout {
  return {
    id: String(row.id),
    date: String(row.date),
    type: row.type === "strength" ? "strength" : "cycling",
    source:
      row.source === "strava" || row.source === "manual"
        ? row.source
        : "apple_watch",
    duration_min: Number(row.duration_min ?? 0),
    active_kcal: Number(row.active_kcal ?? 0),
    distance_km: row.distance_km == null ? null : Number(row.distance_km),
    elevation_m: row.elevation_m == null ? null : Number(row.elevation_m),
    avg_hr: row.avg_hr == null ? null : Number(row.avg_hr),
    max_hr: row.max_hr == null ? null : Number(row.max_hr),
    terrain:
      row.terrain === "road" ||
      row.terrain === "gravel" ||
      row.terrain === "indoor"
        ? row.terrain
        : null,
    notes: row.notes == null ? null : String(row.notes),
    created_at: String(row.created_at ?? ""),
  };
}

function mapStrengthLog(row: Record<string, unknown>): StrengthLog {
  return {
    id: String(row.id),
    workout_id: String(row.workout_id),
    exercise_name: String(row.exercise_name),
    set_number: Number(row.set_number ?? 1),
    weight_kg: Number(row.weight_kg ?? 0),
    reps: Number(row.reps ?? 0),
    rir: Number(row.rir ?? 0),
  };
}

function mapBike(row: Record<string, unknown> | null): BikeMaintenance | null {
  if (!row) return null;

  const presets =
    (row.pressure_presets as PressurePresets | null) ?? DEFAULT_PRESETS;

  return {
    id: String(row.id),
    bike_name: String(row.bike_name ?? "Guerciotti Greto"),
    total_km: Number(row.total_km ?? 0),
    km_since_lube: Number(row.km_since_lube ?? 0),
    chain_km_total: Number(row.chain_km_total ?? 0),
    lube_type: String(row.lube_type ?? "Cycle Ceramic Oil"),
    last_cleaned_at: row.last_cleaned_at
      ? String(row.last_cleaned_at)
      : null,
    pressure_presets: presets,
  };
}

export async function getBikeMaintenance(
  supabase: SupabaseClient,
): Promise<BikeMaintenance | null> {
  const { data, error } = await supabase
    .from("bike_maintenance")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Error leyendo la bici: ${error.message}`);
  return mapBike(data);
}

export async function getTodayData(): Promise<TodayData> {
  const supabase = await createServerSupabase();
  const today = todayISO();
  const since = shiftISO(today, -13);
  const weekStart = shiftISO(today, -6);

  const [healthRes, workoutsRes, bikeRes] = await Promise.all([
    supabase
      .from("daily_health")
      .select("*")
      .gte("date", since)
      .lte("date", today)
      .order("date", { ascending: true }),
    supabase
      .from("workouts")
      .select("*")
      .gte("date", workoutsSinceISO(14))
      .order("date", { ascending: false }),
    supabase.from("bike_maintenance").select("*").limit(1).maybeSingle(),
  ]);

  if (healthRes.error) {
    throw new Error(`Error leyendo la salud: ${healthRes.error.message}`);
  }
  if (workoutsRes.error) {
    throw new Error(`Error leyendo entrenos: ${workoutsRes.error.message}`);
  }

  const health = (healthRes.data ?? []).map(mapHealth);
  const workouts = (workoutsRes.data ?? []).map(mapWorkout);

  const last7 = health.filter((row) => row.date >= weekStart);
  const workouts7 = workouts.filter(
    (workout) => appDateOf(workout.date) >= weekStart,
  );

  const todayRow = health.find((row) => row.date === today) ?? null;

  let latestAnalysis: TodayData["latestAnalysis"] = null;
  for (let i = health.length - 1; i >= 0; i -= 1) {
    const row = health[i];
    if (row.ai_analysis) {
      latestAnalysis = { analysis: row.ai_analysis, date: row.date };
      break;
    }
  }

  return {
    today: todayRow,
    last7,
    workouts7,
    bike: mapBike(bikeRes.data),
    latestAnalysis,
  };
}

export async function getGymData(): Promise<GymData> {
  const supabase = await createServerSupabase();
  const today = todayISO();

  const [workoutsRes, todayHealthRes, analysisRes] = await Promise.all([
    supabase
      .from("workouts")
      .select("*")
      .eq("type", "strength")
      .order("date", { ascending: false })
      .limit(6),
    supabase
      .from("daily_health")
      .select("*")
      .eq("date", today)
      .maybeSingle(),
    supabase
      .from("daily_health")
      .select("ai_analysis")
      .not("ai_analysis", "is", null)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (workoutsRes.error) {
    throw new Error(
      `Error leyendo sesiones de fuerza: ${workoutsRes.error.message}`,
    );
  }

  const workouts = (workoutsRes.data ?? []).map(mapWorkout);
  const ids = workouts.map((workout) => workout.id);

  let logs: StrengthLog[] = [];
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("strength_logs")
      .select("*")
      .in("workout_id", ids)
      .order("set_number", { ascending: true });

    if (error) {
      throw new Error(`Error leyendo series: ${error.message}`);
    }
    logs = (data ?? []).map(mapStrengthLog);
  }

  const sessions: StrengthSession[] = workouts.map((workout) => ({
    workout,
    logs: logs.filter((log) => log.workout_id === workout.id),
  }));

  const todaySession =
    sessions.find(
      (session) => appDateOf(session.workout.date) === today,
    ) ?? null;

  const todayHealth = todayHealthRes.data
    ? mapHealth(todayHealthRes.data)
    : null;

  const latestAnalysis =
    (analysisRes.data?.ai_analysis as AiAnalysis | null) ?? null;

  return {
    todaySession,
    recentSessions: sessions,
    latestAnalysis,
    quadSoreness: todayHealth?.quad_soreness ?? null,
  };
}

export async function getCyclingData(): Promise<CyclingData> {
  const supabase = await createServerSupabase();
  const today = todayISO();

  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .eq("type", "cycling")
    .gte("date", workoutsSinceISO(56))
    .order("date", { ascending: false });

  if (error) {
    throw new Error(`Error leyendo salidas: ${error.message}`);
  }

  const rides = (data ?? []).map(mapWorkout);
  const weekStart = shiftISO(today, -6);
  const prevStart = shiftISO(today, -13);
  const prevEnd = shiftISO(today, -7);

  const inRange = (ride: Workout, start: string, end: string): boolean => {
    const day = appDateOf(ride.date);
    return day >= start && day <= end;
  };

  const sum = (
    rows: Workout[],
    pick: (workout: Workout) => number,
  ): number => rows.reduce((total, row) => total + pick(row), 0);

  const weeklyRides = rides.filter((ride) =>
    inRange(ride, weekStart, today),
  );
  const previousRides = rides.filter((ride) =>
    inRange(ride, prevStart, prevEnd),
  );

  const weekly = {
    hours: round(sum(weeklyRides, (ride) => ride.duration_min) / 60, 1),
    km: round(sum(weeklyRides, (ride) => ride.distance_km ?? 0), 1),
    elevation: Math.round(
      sum(weeklyRides, (ride) => ride.elevation_m ?? 0),
    ),
    kcal: Math.round(sum(weeklyRides, (ride) => ride.active_kcal)),
    rides: weeklyRides.length,
  };

  const previousWeek = {
    hours: round(
      sum(previousRides, (ride) => ride.duration_min) / 60,
      1,
    ),
    km: round(
      sum(previousRides, (ride) => ride.distance_km ?? 0),
      1,
    ),
  };

  const points: EfficiencyPoint[] = rides
    .filter((ride) => {
      const hr = Number(ride.avg_hr ?? 0);
      const distance = Number(ride.distance_km ?? 0);
      return hr > 0 && hr < 155 && ride.duration_min > 0 && distance > 0;
    })
    .map((ride) => {
      const hr = Number(ride.avg_hr);
      const distance = Number(ride.distance_km);
      const speedKmh = distance / (ride.duration_min / 60);
      return {
        date: appDateOf(ride.date),
        value: speedKmh / hr,
        speedKmh: round(speedKmh, 1),
        avgHr: Math.round(hr),
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const efficiencyCurrent =
    points.length > 0 ? points[points.length - 1].value : null;
  const efficiencyAverage =
    points.length > 0
      ? points.reduce((total, point) => total + point.value, 0) /
        points.length
      : null;

  const weeklyBars: WeeklyBucket[] = [];
  for (let index = 3; index >= 0; index -= 1) {
    const start = shiftISO(today, -(6 + 7 * index));
    const end = shiftISO(today, -7 * index);
    const bucketRides = rides.filter((ride) => inRange(ride, start, end));
    weeklyBars.push({
      label: index === 0 ? "Esta sem." : `Sem. -${index}`,
      start,
      end,
      km: round(sum(bucketRides, (ride) => ride.distance_km ?? 0), 1),
      hours: round(
        sum(bucketRides, (ride) => ride.duration_min) / 60,
        1,
      ),
    });
  }

  return {
    recentRides: rides.slice(0, 20),
    weekly,
    previousWeek,
    efficiency: {
      current: efficiencyCurrent,
      average: efficiencyAverage,
      points,
    },
    weeklyBars,
  };
}

export async function getGarageData(): Promise<GarageData> {
  const supabase = await createServerSupabase();
  const bike = await getBikeMaintenance(supabase);

  const since = bike?.last_cleaned_at ?? workoutsSinceISO(60);

  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .eq("type", "cycling")
    .gte("date", since)
    .order("date", { ascending: false });

  if (error) {
    throw new Error(`Error leyendo salidas: ${error.message}`);
  }

  const rides = (data ?? []).map(mapWorkout);

  return {
    bike,
    gravelSinceClean: rides.some((ride) => ride.terrain === "gravel"),
    recentRides: rides.slice(0, 10),
  };
}
