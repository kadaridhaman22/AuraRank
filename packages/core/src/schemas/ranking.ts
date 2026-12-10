import { z } from 'zod';
import {
  ExperienceLevelSchema,
  RankTierSchema,
  StarterCharacterSlugSchema,
} from './common';

export const WeightCategorySchema = z.enum([
  'feather',
  'light',
  'middle',
  'cruiser',
  'heavy',
]);
export type WeightCategory = z.infer<typeof WeightCategorySchema>;

export const AgeBracketSchema = z.enum([
  'teen',
  'prime',
  'masters_40',
  'masters_50',
]);
export type AgeBracket = z.infer<typeof AgeBracketSchema>;

export const GymSplitPresetSchema = z.enum([
  'ppl',
  'upper_lower',
  'bro_split',
  'full_body',
  'custom',
]);
export type GymSplitPreset = z.infer<typeof GymSplitPresetSchema>;

export const WeekdayKeySchema = z.enum([
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
]);
export type WeekdayKey = z.infer<typeof WeekdayKeySchema>;

export const SplitDayPlanSchema = z.object({
  day: WeekdayKeySchema,
  focus: z.string().trim().min(1).max(40),
});
export type SplitDayPlan = z.infer<typeof SplitDayPlanSchema>;

export const LiftCategorySchema = z.enum(['chest', 'back', 'legs', 'shoulders']);
export type LiftCategory = z.infer<typeof LiftCategorySchema>;

export const LiftPrInputSchema = z.object({
  weightKg: z.number().min(1).max(500),
  reps: z.number().int().min(1).max(30).default(1),
});
export type LiftPrInput = z.infer<typeof LiftPrInputSchema>;

export const LiftPrMapSchema = z.object({
  chest: LiftPrInputSchema.optional(),
  back: LiftPrInputSchema.optional(),
  legs: LiftPrInputSchema.optional(),
  shoulders: LiftPrInputSchema.optional(),
});
export type LiftPrMap = z.infer<typeof LiftPrMapSchema>;

export const StrengthAssessmentInputSchema = z.object({
  experienceLevel: ExperienceLevelSchema,
  bodyweightKg: z.number().min(25).max(350),
  age: z.number().int().min(13).max(99),
  splitPreset: GymSplitPresetSchema.default('ppl'),
  splitSchedule: z.array(SplitDayPlanSchema).length(7),
  prs: LiftPrMapSchema.default({}),
  activeCharacterSlug: StarterCharacterSlugSchema.optional(),
});
export type StrengthAssessmentInput = z.input<typeof StrengthAssessmentInputSchema>;
export type ParsedStrengthAssessmentInput = z.infer<typeof StrengthAssessmentInputSchema>;

export const LiftPrBreakdownSchema = z.object({
  lift: LiftCategorySchema,
  label: z.string(),
  weightKg: z.number(),
  reps: z.number().int(),
  estimated1RmKg: z.number(),
  bodyweightRatio: z.number(),
  rankTier: RankTierSchema,
  powerScore: z.number().int(),
  nextTierTargetKg: z.number().nullable(),
});
export type LiftPrBreakdown = z.infer<typeof LiftPrBreakdownSchema>;

export const HeroComparisonEntrySchema = z.object({
  slug: StarterCharacterSlugSchema,
  name: z.string(),
  matchedStage: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  matchedStageTitle: z.string(),
  nextStageTitle: z.string().nullable(),
  nextStagePowerRequired: z.number().int().nullable(),
  stage3PowerRequired: z.number().int(),
  compatibilityScore: z.number().int(),
  relation: z.enum(['surpassed', 'matched', 'chasing']),
  heroRankTitle: z.string().optional(),
  heroRankShortLabel: z.string().optional(),
  inspirationTag: z.string().optional(),
  summary: z.string(),
});
export type HeroComparisonEntry = z.infer<typeof HeroComparisonEntrySchema>;

export const StrengthAssessmentResultSchema = z.object({
  startingRankTier: RankTierSchema,
  startingRankLabel: z.string(),
  calibratedRankTier: RankTierSchema,
  calibratedRankTitle: z.string(),
  hasLiftPrs: z.boolean(),
  powerScore: z.number().int().nonnegative(),
  weightCategory: WeightCategorySchema,
  weightCategoryLabel: z.string(),
  ageBracket: AgeBracketSchema,
  ageBracketLabel: z.string(),
  experienceNote: z.string(),
  liftBreakdowns: z.array(LiftPrBreakdownSchema),
  activeHeroComparison: HeroComparisonEntrySchema.nullable(),
  closestHeroMatch: HeroComparisonEntrySchema,
  heroComparisons: z.array(HeroComparisonEntrySchema),
});
export type StrengthAssessmentResult = z.infer<typeof StrengthAssessmentResultSchema>;

export const SavedStrengthAssessmentSchema = z.object({
  input: StrengthAssessmentInputSchema,
  result: StrengthAssessmentResultSchema,
  updatedAt: z.string(),
});
export type SavedStrengthAssessment = z.infer<typeof SavedStrengthAssessmentSchema>;
