import { z } from 'zod';
import {
  ExperienceLevelSchema,
  IsoDatetimeSchema,
  PrimaryGoalSchema,
  RankTierSchema,
  StarterCharacterSlugSchema,
  TrainingEnvironmentSchema,
  UsernameSchema,
  UuidSchema,
} from './common';
import { SavedStrengthAssessmentSchema } from './ranking';

export const UserFitnessProfileSchema = z.object({
  id: UuidSchema,
  username: UsernameSchema,
  timezone: z.string().min(1),
  timezone_updated_at: IsoDatetimeSchema,
  account_xp: z.number().int().nonnegative(),
  account_level: z.number().int().min(1),
  rank_tier: RankTierSchema,
  training_shards: z.number().int().nonnegative(),
  active_character_id: UuidSchema.nullable(),
  weekly_target: z.number().int().min(1).max(7),
  current_streak_weeks: z.number().int().nonnegative(),
  last_streak_week: z.string().nullable(),
  last_streak_week_start: z.string().nullable(),
  streak_freezes: z.number().int().min(0).max(3),
  bodyweight_kg: z.number().min(25).max(350).nullable(),
  height_cm: z.number().min(100).max(250).nullable(),
  age: z.number().int().min(13).max(99).nullable().optional(),
  strength_rank_tier: RankTierSchema.nullable().optional(),
  strength_assessment: SavedStrengthAssessmentSchema.nullable().optional(),
  experience_level: ExperienceLevelSchema,
  primary_goal: PrimaryGoalSchema,
  training_environment: TrainingEnvironmentSchema,
  onboarding_completed_at: IsoDatetimeSchema.nullable(),
  is_shadow_flagged: z.boolean(),
  created_at: IsoDatetimeSchema,
});
export type UserFitnessProfile = z.infer<typeof UserFitnessProfileSchema>;

export const InitializeProfileRequestSchema = z.object({
  p_username: UsernameSchema,
  p_starter_character_slug: StarterCharacterSlugSchema.default('kairo-vanguard'),
  p_timezone: z.string().min(1).default('Asia/Kolkata'),
  p_weekly_target: z.number().int().min(1).max(7).default(3),
  p_experience_level: ExperienceLevelSchema.default('beginner'),
  p_primary_goal: PrimaryGoalSchema.default('general_fitness'),
  p_training_environment: TrainingEnvironmentSchema.default('gym'),
  p_bodyweight_kg: z.number().min(25).max(350).nullable().optional(),
  p_height_cm: z.number().min(100).max(250).nullable().optional(),
});
export type InitializeProfileRequest = z.input<typeof InitializeProfileRequestSchema>;

export const InitializeProfileResponseSchema = z.object({
  status: z.enum(['initialized', 'already_initialized']),
  active_character_id: UuidSchema.optional(),
});
export type InitializeProfileResponse = z.infer<typeof InitializeProfileResponseSchema>;

export const UpdateProfileSettingsRequestSchema = z.object({
  p_weekly_target: z.number().int().min(1).max(7).nullable().optional(),
  p_bodyweight_kg: z.number().min(25).max(350).nullable().optional(),
  p_timezone: z.string().min(1).nullable().optional(),
  p_active_character_id: UuidSchema.nullable().optional(),
  p_experience_level: ExperienceLevelSchema.nullable().optional(),
  p_primary_goal: PrimaryGoalSchema.nullable().optional(),
  p_training_environment: TrainingEnvironmentSchema.nullable().optional(),
  p_height_cm: z.number().min(100).max(250).nullable().optional(),
});
export type UpdateProfileSettingsRequest = z.infer<typeof UpdateProfileSettingsRequestSchema>;

export const UpdateProfileSettingsResponseSchema = z.object({
  status: z.literal('updated'),
});
export type UpdateProfileSettingsResponse = z.infer<typeof UpdateProfileSettingsResponseSchema>;
