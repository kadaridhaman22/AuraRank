import { z } from 'zod';
import { IsoDatetimeSchema, RankTierSchema, UuidSchema } from './common';

export const QuestCadenceSchema = z.enum(['daily', 'weekly']);
export type QuestCadence = z.infer<typeof QuestCadenceSchema>;

export const QuestRuleTypeSchema = z.enum([
  'complete_workouts',
  'working_sets',
  'cardio_minutes',
  'strength_sets',
  'bodyweight_sets',
]);
export type QuestRuleType = z.infer<typeof QuestRuleTypeSchema>;

export const QuestFocusCategorySchema = z.enum(['strength', 'bodyweight', 'cardio']);
export type QuestFocusCategory = z.infer<typeof QuestFocusCategorySchema>;

export const QuestSchema = z.object({
  id: UuidSchema,
  slug: z.string().min(1),
  cadence: QuestCadenceSchema,
  title: z.string().min(1),
  description: z.string(),
  rule_type: QuestRuleTypeSchema,
  target_value: z.number().int().positive(),
  reward_account_xp: z.number().int().nonnegative(),
  reward_shards: z.number().int().nonnegative(),
  character_slug: z.string().nullable().optional(),
  focus_category: QuestFocusCategorySchema.nullable().optional(),
  is_active: z.boolean(),
});
export type Quest = z.infer<typeof QuestSchema>;

// Matches the item shape returned by public.sync_active_quests()
export const ActiveQuestItemSchema = z.object({
  user_quest_id: UuidSchema,
  quest_id: UuidSchema,
  slug: z.string().min(1),
  cadence: QuestCadenceSchema,
  title: z.string().min(1),
  description: z.string(),
  rule_type: QuestRuleTypeSchema,
  target_value: z.number().int().positive(),
  progress_value: z.number().int().nonnegative(),
  reward_account_xp: z.number().int().nonnegative(),
  reward_shards: z.number().int().nonnegative(),
  character_slug: z.string().nullable().optional(),
  focus_category: QuestFocusCategorySchema.nullable().optional(),
  period_key: z.string().min(1),
  completed_at: IsoDatetimeSchema.nullable(),
  claimed_at: IsoDatetimeSchema.nullable(),
});
export type ActiveQuestItem = z.infer<typeof ActiveQuestItemSchema>;

export const SyncActiveQuestsResponseSchema = z.array(ActiveQuestItemSchema);
export type SyncActiveQuestsResponse = z.infer<typeof SyncActiveQuestsResponseSchema>;

export const ClaimQuestRequestSchema = z.object({
  p_user_quest_id: UuidSchema,
});
export type ClaimQuestRequest = z.infer<typeof ClaimQuestRequestSchema>;

export const ClaimQuestResponseSchema = z.object({
  status: z.enum(['claimed', 'already_claimed']),
  reward_account_xp: z.number().int().nonnegative().optional(),
  reward_shards: z.number().int().nonnegative().optional(),
  account_level: z.number().int().min(1).optional(),
  rank_tier: RankTierSchema.optional(),
});
export type ClaimQuestResponse = z.infer<typeof ClaimQuestResponseSchema>;

export const AchievementCategorySchema = z.enum([
  'consistency',
  'volume',
  'strength',
  'character',
  'milestone',
]);
export type AchievementCategory = z.infer<typeof AchievementCategorySchema>;

export const AchievementRuleTypeSchema = z.enum([
  'total_workouts',
  'total_working_sets',
  'streak_weeks',
  'account_level',
  'prs_hit',
  'character_stage',
]);
export type AchievementRuleType = z.infer<typeof AchievementRuleTypeSchema>;

export const AchievementSchema = z.object({
  id: UuidSchema,
  slug: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  category: AchievementCategorySchema,
  rule_type: AchievementRuleTypeSchema,
  target_value: z.number().int().positive(),
  reward_account_xp: z.number().int().nonnegative(),
  reward_shards: z.number().int().nonnegative(),
  badge_key: z.string().min(1),
  is_active: z.boolean(),
  created_at: IsoDatetimeSchema,
});
export type Achievement = z.infer<typeof AchievementSchema>;

export const UserAchievementSchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema,
  achievement_id: UuidSchema,
  unlocked_at: IsoDatetimeSchema,
  claimed_at: IsoDatetimeSchema.nullable(),
});
export type UserAchievement = z.infer<typeof UserAchievementSchema>;

export const ClaimAchievementRequestSchema = z.object({
  p_user_achievement_id: UuidSchema,
});
export type ClaimAchievementRequest = z.infer<typeof ClaimAchievementRequestSchema>;

export const ClaimAchievementResponseSchema = z.object({
  status: z.enum(['claimed', 'already_claimed']),
  reward_account_xp: z.number().int().nonnegative().optional(),
  reward_shards: z.number().int().nonnegative().optional(),
  account_level: z.number().int().min(1).optional(),
  rank_tier: RankTierSchema.optional(),
});
export type ClaimAchievementResponse = z.infer<typeof ClaimAchievementResponseSchema>;
