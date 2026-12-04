import type { RankTier } from '../schemas/common';
import type { CharacterEvolutionStage, UserCharacter } from '../schemas/character';

/**
 * Read-only UI preview helpers matching PostgreSQL formulas in
 * supabase/migrations/0002_rpc_functions.sql and 0003.
 *
 * Authoritative progression ALWAYS executes server-side in PostgreSQL RPCs.
 */
export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(Math.floor(level), 1);
  return Math.floor(150 * Math.pow(safeLevel, 1.4));
}

export function rankTierForLevel(level: number): RankTier {
  if (level >= 50) return 'S';
  if (level >= 35) return 'A';
  if (level >= 22) return 'B';
  if (level >= 12) return 'C';
  if (level >= 5) return 'D';
  return 'E';
}

export function getLevelProgressRatio(currentXp: number, level: number): number {
  const required = xpRequiredForLevel(level);
  if (required <= 0) return 0;
  return Math.min(Math.max(currentXp / required, 0), 1);
}

export interface EvolutionReadiness {
  canEvolve: boolean;
  missingLevel: number;
  missingWorkouts: number;
  missingShards: number;
}

export function checkEvolutionReadiness(
  userCharacter: Pick<UserCharacter, 'char_level' | 'workouts_completed' | 'current_stage'>,
  nextStage: Pick<
    CharacterEvolutionStage,
    'stage_number' | 'min_char_level' | 'min_workouts_with' | 'required_shards'
  >,
  availableShards: number,
): EvolutionReadiness {
  const missingLevel = Math.max(nextStage.min_char_level - userCharacter.char_level, 0);
  const missingWorkouts = Math.max(
    nextStage.min_workouts_with - userCharacter.workouts_completed,
    0,
  );
  const missingShards = Math.max(nextStage.required_shards - availableShards, 0);
  const isNextSequential = nextStage.stage_number === userCharacter.current_stage + 1;

  return {
    canEvolve:
      isNextSequential &&
      missingLevel === 0 &&
      missingWorkouts === 0 &&
      missingShards === 0,
    missingLevel,
    missingWorkouts,
    missingShards,
  };
}

export function estimateWorkoutXpPreview(input: {
  durationSeconds: number;
  workingSets: number;
  cardioSeconds?: number;
  streakWeeks?: number;
}): number {
  const cardioSeconds = input.cardioSeconds ?? 0;
  if (input.durationSeconds < 600 || (input.workingSets < 4 && cardioSeconds < 900)) {
    return 0;
  }
  const baseXp = 100;
  const tier1Sets = Math.min(input.workingSets, 12) * 10;
  const tier2Sets = Math.max(Math.min(input.workingSets, 20) - 12, 0) * 5;
  const streakMult = Math.min(1.0 + (input.streakWeeks ?? 0) * 0.05, 1.3);
  return Math.min(Math.floor((baseXp + tier1Sets + tier2Sets) * streakMult), 600);
}
