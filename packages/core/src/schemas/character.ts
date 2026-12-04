import { z } from 'zod';
import { IsoDatetimeSchema, UuidSchema } from './common';

export const CharacterArchetypeSchema = z.enum(['vanguard', 'striker', 'sage']);
export type CharacterArchetype = z.infer<typeof CharacterArchetypeSchema>;

export const CharacterRaritySchema = z.enum(['common', 'rare', 'epic', 'legendary']);
export type CharacterRarity = z.infer<typeof CharacterRaritySchema>;

export const CharacterSchema = z.object({
  id: UuidSchema,
  slug: z.string().min(1),
  name: z.string().min(1),
  archetype: CharacterArchetypeSchema,
  rarity: CharacterRaritySchema,
  lore: z.string(),
  focus_bonus: z.record(z.unknown()),
  unlock_rule: z.record(z.unknown()),
  is_active: z.boolean(),
});
export type Character = z.infer<typeof CharacterSchema>;

export const CharacterEvolutionStageSchema = z.object({
  id: UuidSchema,
  character_id: UuidSchema,
  stage_number: z.number().int().min(1).max(5),
  title: z.string().min(1),
  min_char_level: z.number().int().min(1),
  min_workouts_with: z.number().int().nonnegative(),
  required_shards: z.number().int().nonnegative(),
  asset_key: z.string().min(1),
  remote_asset_url: z.string().url().nullable(),
});
export type CharacterEvolutionStage = z.infer<typeof CharacterEvolutionStageSchema>;

export const UserCharacterSchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema,
  character_id: UuidSchema,
  char_xp: z.number().int().nonnegative(),
  char_level: z.number().int().min(1),
  current_stage: z.number().int().min(1),
  workouts_completed: z.number().int().nonnegative(),
  unlocked_at: IsoDatetimeSchema,
});
export type UserCharacter = z.infer<typeof UserCharacterSchema>;

export const TrainCharacterWithShardsRequestSchema = z.object({
  p_user_character_id: UuidSchema,
  p_shards: z.number().int().min(1).max(500),
  p_idempotency_key: UuidSchema,
});
export type TrainCharacterWithShardsRequest = z.infer<
  typeof TrainCharacterWithShardsRequestSchema
>;

export const TrainCharacterWithShardsResponseSchema = z.object({
  status: z.enum(['trained', 'idempotent_replay']),
  shards_spent: z.number().int().nonnegative().optional(),
  char_xp_gained: z.number().int().nonnegative().optional(),
  char_xp: z.number().int().nonnegative(),
  char_level: z.number().int().min(1),
  remaining_shards: z.number().int().nonnegative().optional(),
});
export type TrainCharacterWithShardsResponse = z.infer<
  typeof TrainCharacterWithShardsResponseSchema
>;

export const EvolveCharacterRequestSchema = z.object({
  p_user_character_id: UuidSchema,
});
export type EvolveCharacterRequest = z.infer<typeof EvolveCharacterRequestSchema>;

export const EvolveCharacterResponseSchema = z.object({
  status: z.literal('evolved'),
  new_stage: z.number().int().min(2),
  stage_title: z.string().min(1),
  asset_key: z.string().min(1),
});
export type EvolveCharacterResponse = z.infer<typeof EvolveCharacterResponseSchema>;
