import { z } from 'zod';

export const UuidSchema = z.string().uuid();

// Accepts ISO-8601 strings with Z or explicit UTC offset (e.g. +05:30, +00:00)
export const IsoDatetimeSchema = z.string().datetime({ offset: true });

export const UsernameSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_]{3,24}$/, 'Username must be 3-24 letters, numbers, or underscores.');

export const RankTierSchema = z.enum(['E', 'D', 'C', 'B', 'A', 'S']);
export type RankTier = z.infer<typeof RankTierSchema>;

export const ExperienceLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const PrimaryGoalSchema = z.enum([
  'strength',
  'hypertrophy',
  'fat_loss',
  'endurance',
  'general_fitness',
]);
export type PrimaryGoal = z.infer<typeof PrimaryGoalSchema>;

export const TrainingEnvironmentSchema = z.enum(['gym', 'home', 'both']);
export type TrainingEnvironment = z.infer<typeof TrainingEnvironmentSchema>;

export const StarterCharacterSlugSchema = z.enum([
  'kairo-vanguard',
  'ren-striker',
  'torin-sentinel',
  'dax-emberguard',
  'soren-voidrunner',
  'aria-sage',
  'nyra-dawnweaver',
  'mira-verdantscout',
  'elara-moonblade',
  'talia-frostoracle',
]);
export type StarterCharacterSlug = z.infer<typeof StarterCharacterSlugSchema>;
