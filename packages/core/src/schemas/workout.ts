import { z } from 'zod';
import { IsoDatetimeSchema, RankTierSchema, UuidSchema } from './common';

export const ExerciseCategorySchema = z.enum(['strength', 'bodyweight', 'cardio', 'mobility']);
export type ExerciseCategory = z.infer<typeof ExerciseCategorySchema>;

export const ExerciseSchema = z.object({
  id: UuidSchema,
  created_by: UuidSchema.nullable(),
  slug: z.string().nullable(),
  name: z.string().min(2).max(80),
  category: ExerciseCategorySchema,
  primary_muscle: z.string().min(1),
  equipment: z.string().min(1),
  is_verified: z.boolean(),
});
export type Exercise = z.infer<typeof ExerciseSchema>;

export const TemplateEnvironmentSchema = z.enum(['gym', 'home', 'any']);
export type TemplateEnvironment = z.infer<typeof TemplateEnvironmentSchema>;

export const TemplateDifficultySchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type TemplateDifficulty = z.infer<typeof TemplateDifficultySchema>;

export const WorkoutTemplateSchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema.nullable(),
  slug: z.string().nullable(),
  title: z.string().min(2).max(80),
  description: z.string(),
  environment: TemplateEnvironmentSchema,
  difficulty: TemplateDifficultySchema,
  is_official: z.boolean(),
  created_at: IsoDatetimeSchema,
});
export type WorkoutTemplate = z.infer<typeof WorkoutTemplateSchema>;

export const WorkoutTemplateExerciseSchema = z.object({
  id: UuidSchema,
  template_id: UuidSchema,
  exercise_id: UuidSchema,
  sort_order: z.number().int().min(1).max(50),
  target_sets: z.number().int().min(1).max(20),
  target_reps_min: z.number().int().min(1).max(500).nullable(),
  target_reps_max: z.number().int().min(1).max(500).nullable(),
  target_duration_seconds: z.number().int().min(5).max(7200).nullable(),
  rest_seconds: z.number().int().min(10).max(600),
});
export type WorkoutTemplateExercise = z.infer<typeof WorkoutTemplateExerciseSchema>;

export const WorkoutValidationStatusSchema = z.enum([
  'valid',
  'capped',
  'unqualified',
  'flagged',
]);
export type WorkoutValidationStatus = z.infer<typeof WorkoutValidationStatusSchema>;

export const WorkoutSetInputSchema = z
  .object({
    exercise_id: UuidSchema,
    reps: z.number().int().min(1).max(500).nullable().optional(),
    weight_kg: z.number().min(0).max(600).optional(),
    duration_seconds: z.number().int().min(1).max(14400).nullable().optional(),
    is_warmup: z.boolean().optional(),
  })
  .refine((s) => s.reps != null || s.duration_seconds != null, {
    message: 'Each set must include reps or duration_seconds.',
  });
export type WorkoutSetInput = z.infer<typeof WorkoutSetInputSchema>;

export const WorkoutSetRecordSchema = z.object({
  id: UuidSchema,
  workout_id: UuidSchema,
  user_id: UuidSchema,
  exercise_id: UuidSchema,
  set_order: z.number().int().min(1).max(100),
  reps: z.number().int().min(1).max(500).nullable(),
  weight_kg: z.number().min(0).max(600).nullable(),
  duration_seconds: z.number().int().min(1).max(14400).nullable(),
  is_warmup: z.boolean(),
  is_pr: z.boolean(),
});
export type WorkoutSetRecord = z.infer<typeof WorkoutSetRecordSchema>;

export const WorkoutSessionSchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema,
  idempotency_key: UuidSchema,
  template_id: UuidSchema.nullable(),
  title: z.string().min(1).max(100),
  started_at: IsoDatetimeSchema,
  ended_at: IsoDatetimeSchema,
  duration_seconds: z.number().int().nonnegative(),
  active_seconds: z.number().int().min(60).max(14400),
  paused_seconds: z.number().int().nonnegative(),
  user_character_id: UuidSchema.nullable(),
  xp_awarded: z.number().int().nonnegative(),
  validation_status: WorkoutValidationStatusSchema,
  created_at: IsoDatetimeSchema,
});
export type WorkoutSession = z.infer<typeof WorkoutSessionSchema>;

export const CompleteWorkoutRequestSchema = z
  .object({
    p_idempotency_key: UuidSchema,
    p_title: z.string().trim().min(1).max(100),
    p_started_at: IsoDatetimeSchema,
    p_ended_at: IsoDatetimeSchema,
    p_active_seconds: z.number().int().min(60).max(14400),
    p_paused_seconds: z.number().int().nonnegative(),
    p_template_id: UuidSchema.nullable().optional(),
    p_sets: z.array(WorkoutSetInputSchema).max(60),
  })
  .refine((w) => new Date(w.p_ended_at).getTime() > new Date(w.p_started_at).getTime(), {
    message: 'p_ended_at must be after p_started_at.',
  })
  .refine(
    (w) => {
      const wallSeconds = Math.floor(
        (new Date(w.p_ended_at).getTime() - new Date(w.p_started_at).getTime()) / 1000,
      );
      return wallSeconds >= 60 && wallSeconds <= 14400;
    },
    {
      message: 'Total workout duration must be between 1 minute and 4 hours.',
    },
  )
  .refine(
    (w) => {
      const wallSeconds = Math.floor(
        (new Date(w.p_ended_at).getTime() - new Date(w.p_started_at).getTime()) / 1000,
      );
      return Math.abs(w.p_active_seconds + w.p_paused_seconds - wallSeconds) <= 1;
    },
    {
      message: 'Active and paused seconds must match wall duration within 1 second.',
    },
  );
export type CompleteWorkoutRequest = z.infer<typeof CompleteWorkoutRequestSchema>;

export const CreateCustomWorkoutTemplateExerciseInputSchema = z
  .object({
    exercise_id: UuidSchema,
    target_sets: z.number().int().min(1).max(20),
    target_reps_min: z.number().int().min(1).max(500).nullable().optional(),
    target_reps_max: z.number().int().min(1).max(500).nullable().optional(),
    target_duration_seconds: z.number().int().min(5).max(7200).nullable().optional(),
    rest_seconds: z.number().int().min(10).max(600),
  })
  .refine((ex) => ex.target_reps_min != null || ex.target_duration_seconds != null, {
    message: 'Each routine exercise must define target reps or target duration.',
  });
export type CreateCustomWorkoutTemplateExerciseInput = z.infer<
  typeof CreateCustomWorkoutTemplateExerciseInputSchema
>;

export const CreateCustomWorkoutTemplateRequestSchema = z.object({
  p_title: z.string().trim().min(2).max(80),
  p_description: z.string().trim().max(500).default(''),
  p_environment: TemplateEnvironmentSchema,
  p_difficulty: TemplateDifficultySchema,
  p_exercises: z.array(CreateCustomWorkoutTemplateExerciseInputSchema).min(1).max(50),
});
export type CreateCustomWorkoutTemplateRequest = z.input<
  typeof CreateCustomWorkoutTemplateRequestSchema
>;

export const UpdateCustomWorkoutTemplateRequestSchema = CreateCustomWorkoutTemplateRequestSchema.extend({
  p_template_id: UuidSchema,
});
export type UpdateCustomWorkoutTemplateRequest = z.input<
  typeof UpdateCustomWorkoutTemplateRequestSchema
>;

export const UnlockedAchievementSummarySchema = z.object({
  achievement_id: UuidSchema,
  slug: z.string(),
  title: z.string(),
  reward_account_xp: z.number().int().nonnegative(),
  reward_shards: z.number().int().nonnegative(),
});
export type UnlockedAchievementSummary = z.infer<typeof UnlockedAchievementSummarySchema>;

export const CompleteWorkoutResponseSchema = z.object({
  status: z.enum(['completed', 'idempotent_replay']),
  active_seconds: z.number().int().min(60).max(14400).optional(),
  paused_seconds: z.number().int().nonnegative().optional(),
  workout_id: UuidSchema,
  xp_awarded: z.number().int().nonnegative(),
  char_xp_gained: z.number().int().nonnegative().optional(),
  validation_status: WorkoutValidationStatusSchema,
  account_xp: z.number().int().nonnegative().optional(),
  account_level: z.number().int().min(1),
  rank_tier: RankTierSchema,
  char_level: z.number().int().min(1).optional(),
  prs_hit: z.number().int().nonnegative().optional(),
  streak_weeks: z.number().int().nonnegative(),
  achievements_unlocked: z.array(UnlockedAchievementSummarySchema).optional(),
});
export type CompleteWorkoutResponse = z.infer<typeof CompleteWorkoutResponseSchema>;
