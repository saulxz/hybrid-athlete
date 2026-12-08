export type ReadinessStatus = "green" | "yellow" | "red";
export type WorkoutType = "cycling" | "strength";
export type WorkoutSource = "apple_watch" | "strava" | "manual";
export type Terrain = "road" | "gravel" | "indoor";

export interface AiAnalysis {
  status: ReadinessStatus;
  headline: string;
  cycling_advice: string;
  gym_advice: string;
  nutrition_note: string;
}

export interface DailyHealth {
  id: string;
  date: string;
  resting_hr: number | null;
  hrv_ms: number | null;
  sleep_hours: number | null;
  quad_soreness: number | null;
  readiness_status: ReadinessStatus | null;
  ai_analysis: AiAnalysis | null;
  created_at: string;
}

export interface Workout {
  id: string;
  date: string;
  type: WorkoutType;
  source: WorkoutSource;
  duration_min: number;
  active_kcal: number;
  distance_km: number | null;
  elevation_m: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  terrain: Terrain | null;
  notes: string | null;
  created_at: string;
}

export interface StrengthLog {
  id: string;
  workout_id: string;
  exercise_name: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rir: number;
}

export interface PressurePreset {
  front: number;
  rear: number;
}

export interface PressurePresets {
  road: PressurePreset;
  gravel: PressurePreset;
}

export interface BikeMaintenance {
  id: string;
  bike_name: string;
  total_km: number;
  km_since_lube: number;
  chain_km_total: number;
  lube_type: string;
  last_cleaned_at: string | null;
  pressure_presets: PressurePresets;
}

export interface StrengthSession {
  workout: Workout;
  logs: StrengthLog[];
}

export interface EfficiencyPoint {
  date: string;
  value: number;
  speedKmh: number;
  avgHr: number;
}

export interface WeeklyBucket {
  label: string;
  start: string;
  end: string;
  km: number;
  hours: number;
}

export interface TodayData {
  today: DailyHealth | null;
  last7: DailyHealth[];
  workouts7: Workout[];
  bike: BikeMaintenance | null;
  latestAnalysis: { analysis: AiAnalysis; date: string } | null;
}

export interface GymData {
  todaySession: StrengthSession | null;
  recentSessions: StrengthSession[];
  latestAnalysis: AiAnalysis | null;
  quadSoreness: number | null;
}

export interface CyclingData {
  recentRides: Workout[];
  weekly: {
    hours: number;
    km: number;
    elevation: number;
    kcal: number;
    rides: number;
  };
  previousWeek: { hours: number; km: number };
  efficiency: {
    current: number | null;
    average: number | null;
    points: EfficiencyPoint[];
  };
  weeklyBars: WeeklyBucket[];
}

export interface GarageData {
  bike: BikeMaintenance | null;
  gravelSinceClean: boolean;
  recentRides: Workout[];
}
