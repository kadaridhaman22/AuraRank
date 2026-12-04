import type {
  ExperienceLevel,
  PrimaryGoal,
  StarterCharacterSlug,
  TrainingEnvironment,
} from '@aurarank/core';

export const STARTER_CHARACTERS: Array<{
  slug: StarterCharacterSlug;
  name: string;
  archetype: string;
  bonus: string;
  lore: string;
}> = [
  {
    slug: 'kairo-vanguard',
    name: 'Kairo, Iron Vanguard',
    archetype: 'Vanguard • Strength',
    bonus: '+10% Companion XP on Strength sessions',
    lore: 'Frontline breaker forged through disciplined barbell & resistance training.',
  },
  {
    slug: 'ren-striker',
    name: 'Ren, Shadow Striker',
    archetype: 'Striker • Bodyweight',
    bonus: '+10% Companion XP on Bodyweight sessions',
    lore: 'Agile calisthenics hunter turning bodyweight mastery into relentless speed.',
  },
  {
    slug: 'aria-sage',
    name: 'Aria, Tempest Sage',
    archetype: 'Sage • Cardio',
    bonus: '+10% Companion XP on Cardio sessions',
    lore: 'Endurance specialist whose stamina keeps your aura burning past fatigue.',
  },
];

export const EXPERIENCE_OPTIONS: Array<{ value: ExperienceLevel; label: string }> = [
  { value: 'beginner', label: 'Beginner (< 6 mo)' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export const GOAL_OPTIONS: Array<{ value: PrimaryGoal; label: string }> = [
  { value: 'general_fitness', label: 'General Fitness' },
  { value: 'strength', label: 'Strength' },
  { value: 'hypertrophy', label: 'Muscle Growth' },
  { value: 'fat_loss', label: 'Fat Loss' },
  { value: 'endurance', label: 'Endurance' },
];

export const ENVIRONMENT_OPTIONS: Array<{ value: TrainingEnvironment; label: string }> = [
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
  { value: 'both', label: 'Gym & Home' },
];
