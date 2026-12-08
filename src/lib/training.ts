export type MuscleGroup = "lower" | "upper";

export interface ExerciseTemplate {
  id: string;
  name: string;
  group: MuscleGroup;
  target: string;
  sets: number;
  baseRir: number;
}

export const FULL_BODY_TEMPLATE: ExerciseTemplate[] = [
  {
    id: "leg-press",
    name: "Leg Press",
    group: "lower",
    target: "Cuádriceps · glúteo",
    sets: 2,
    baseRir: 1,
  },
  {
    id: "sldl",
    name: "SLDL",
    group: "lower",
    target: "Isquios · glúteo · bisagra",
    sets: 2,
    baseRir: 1,
  },
  {
    id: "lat-pulldown",
    name: "Lat Pulldown",
    group: "upper",
    target: "Dorsal · bíceps",
    sets: 2,
    baseRir: 1,
  },
  {
    id: "seated-shoulder-press",
    name: "Seated Shoulder Press",
    group: "upper",
    target: "Hombro · tríceps",
    sets: 2,
    baseRir: 1,
  },
];

/**
 * Regla de interferencia: si los cuádriceps están cargados (>= 3/5) o el
 * consejo de la IA menciona RIR 2, el tren inferior trabaja a RIR 2 y se
 * elimina el cardio posterior.
 */
export function suggestedRir(
  group: MuscleGroup,
  quadSoreness: number | null,
  gymAdvice?: string | null,
): number {
  const adviceMentionsRir2 = Boolean(gymAdvice && /RIR\s*2/i.test(gymAdvice));
  if (group === "lower" && ((quadSoreness ?? 0) >= 3 || adviceMentionsRir2)) {
    return 2;
  }
  return 1;
}
