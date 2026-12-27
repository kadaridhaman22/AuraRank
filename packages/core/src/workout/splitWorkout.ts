import type { Exercise } from '../schemas/workout';
import type { TemplateExerciseSeed } from './sessionEngine';

const SPLIT_MUSCLE_MAP: Record<string, string[]> = {
  chest: ['chest', 'triceps'],
  back: ['back', 'biceps', 'hamstrings'],
  legs: ['legs', 'hamstrings'],
  shoulders: ['shoulders', 'triceps'],
  arms: ['biceps', 'triceps'],
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
  lower: ['legs', 'hamstrings', 'core'],
  'full body': ['chest', 'back', 'legs', 'shoulders', 'core'],
  'cardio & core': ['cardio', 'core', 'full_body'],
};

/**
 * Selects up to `limit` exercises matching a gym split focus (e.g. Push, Pull, Legs, Chest)
 * and builds TemplateExerciseSeed entries ready to start an ActiveWorkoutSession.
 */
export function buildSplitExerciseSeeds(
  focus: string,
  allExercises: readonly Exercise[],
  limit = 5,
): TemplateExerciseSeed[] {
  const key = focus.trim().toLowerCase();
  const targetMuscles = SPLIT_MUSCLE_MAP[key] ?? [];

  let matched =
    targetMuscles.length > 0
      ? allExercises.filter(
          (ex) =>
            targetMuscles.includes(ex.primary_muscle.toLowerCase()) ||
            (key === 'cardio & core' && ex.category === 'cardio'),
        )
      : [...allExercises];

  if (matched.length === 0) {
    matched = [...allExercises];
  }

  // Prefer verified catalog exercises first, then limit
  const sorted = [...matched].sort((a, b) => Number(b.is_verified) - Number(a.is_verified));
  return sorted.slice(0, limit).map((exercise) => {
    const isTimed = exercise.category === 'cardio' || exercise.primary_muscle === 'core';
    return {
      exercise,
      targetSets: 3,
      targetRepsMin: isTimed ? null : 10,
      targetDurationSeconds: isTimed ? 45 : null,
      restSeconds: isTimed ? 60 : 90,
    };
  });
}
