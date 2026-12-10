import { z } from 'zod';
import { IsoDatetimeSchema, UuidSchema } from '../schemas/common';
import type { WorkoutSetRecord } from '../schemas/workout';

export const XpLedgerRowSchema = z.object({
  id: UuidSchema,
  source_type: z.string(),
  source_id: UuidSchema,
  account_xp_delta: z.number().int(),
  char_xp_delta: z.number().int(),
  metadata: z.unknown(),
  created_at: IsoDatetimeSchema,
});
export type XpLedgerRow = z.infer<typeof XpLedgerRowSchema>;

/** XP breakdown written by complete_workout into xp_transactions.metadata. Missing keys default to zero. */
export const WorkoutXpBreakdownSchema = z.object({
  base_xp: z.number().nonnegative().default(0),
  set_xp: z.number().nonnegative().default(0),
  pr_xp: z.number().nonnegative().default(0),
  streak_mult: z.number().positive().default(1),
  active_seconds: z.number().int().nonnegative().default(0),
  paused_seconds: z.number().int().nonnegative().default(0),
  working_sets: z.number().int().nonnegative().default(0),
  prs_hit: z.number().int().nonnegative().default(0),
});
export type WorkoutXpBreakdown = z.infer<typeof WorkoutXpBreakdownSchema>;

export function parseWorkoutXpBreakdown(metadata: unknown): WorkoutXpBreakdown {
  const parsed = WorkoutXpBreakdownSchema.safeParse(metadata ?? {});
  return parsed.success ? parsed.data : WorkoutXpBreakdownSchema.parse({});
}

export interface WorkoutSetSummary {
  workingSets: number;
  warmupSets: number;
  prSets: number;
  /** Sum of reps x weight across working sets that have both values. */
  volumeKg: number;
  /** Sum of duration across working sets that are timed. */
  timedSeconds: number;
}

type SummarizableSet = Pick<
  WorkoutSetRecord,
  'reps' | 'weight_kg' | 'duration_seconds' | 'is_warmup' | 'is_pr'
>;

export function summarizeWorkoutSets(sets: ReadonlyArray<SummarizableSet>): WorkoutSetSummary {
  let workingSets = 0;
  let warmupSets = 0;
  let prSets = 0;
  let volumeKg = 0;
  let timedSeconds = 0;

  for (const set of sets) {
    if (set.is_warmup) {
      warmupSets += 1;
    } else {
      workingSets += 1;
      if (set.reps != null && set.weight_kg != null) {
        volumeKg += set.reps * set.weight_kg;
      }
      if (set.duration_seconds != null) {
        timedSeconds += set.duration_seconds;
      }
    }
    if (set.is_pr) prSets += 1;
  }

  return {
    workingSets,
    warmupSets,
    prSets,
    volumeKg: Math.round(volumeKg * 100) / 100,
    timedSeconds,
  };
}
