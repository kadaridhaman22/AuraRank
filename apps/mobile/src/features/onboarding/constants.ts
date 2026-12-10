import type {
  ExperienceLevel,
  PrimaryGoal,
  TrainingEnvironment,
} from '@aurarank/core';
import { CHARACTER_CATALOG } from '@aurarank/core';

export const STARTER_CHARACTERS = CHARACTER_CATALOG;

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
