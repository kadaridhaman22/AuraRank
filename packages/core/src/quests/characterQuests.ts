import { CHARACTER_CATALOG, type CharacterFocusCategory } from '../characters/catalog';
import type { CharacterEvolutionStage, UserCharacter } from '../schemas/character';
import type { StarterCharacterSlug } from '../schemas/common';
import type { ActiveQuestItem } from '../schemas/quests-achievements';

export interface CharacterTrainingTask {
  id: string;
  cadence: 'daily' | 'weekly';
  title: string;
  description: string;
  focusCategory: CharacterFocusCategory;
  targetText: string;
  bonusNote: string;
}

export interface CharacterEvolutionTask {
  id: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  completed: boolean;
}

export interface CharacterQuestProfile {
  slug: StarterCharacterSlug;
  disciplineTitle: string;
  greetingLine: string;
  focusLabel: string;
  tasks: readonly CharacterTrainingTask[];
}

export const CHARACTER_QUEST_PROFILES: Record<StarterCharacterSlug, CharacterQuestProfile> = {
  'kairo-vanguard': {
    slug: 'kairo-vanguard',
    disciplineTitle: 'Iron Vanguard Strength Trials',
    greetingLine: 'Heavy compounds forge unbreakable rank. Let’s move serious weight today.',
    focusLabel: 'Strength · +10% Companion XP',
    tasks: [
      {
        id: 'kairo-daily-press',
        cadence: 'daily',
        title: 'Heavy Compound Sets',
        description: 'Log 6+ working sets on barbell or dumbbell strength lifts.',
        focusCategory: 'strength',
        targetText: '6 strength sets',
        bonusNote: '+10% Strength XP',
      },
      {
        id: 'kairo-daily-session',
        cadence: 'daily',
        title: 'Iron Readiness Check',
        description: 'Complete 1 qualified session with Kairo equipped.',
        focusCategory: 'strength',
        targetText: '1 session',
        bonusNote: 'Builds Stage 2/3 workouts',
      },
      {
        id: 'kairo-weekly-pr',
        cadence: 'weekly',
        title: 'Break a Strength Ceiling',
        description: 'Push a Chest, Back, Leg, or Shoulder lift toward a new PR.',
        focusCategory: 'strength',
        targetText: '3 strength workouts / wk',
        bonusNote: '+25 PR XP Bonus',
      },
    ],
  },
  'ren-striker': {
    slug: 'ren-striker',
    disciplineTitle: 'Shadow Striker Calisthenics',
    greetingLine: 'Speed and crisp reps separate hunters from shadows. Stay sharp.',
    focusLabel: 'Bodyweight · +10% Companion XP',
    tasks: [
      {
        id: 'ren-daily-calisthenics',
        cadence: 'daily',
        title: 'Shadow Rep Circuit',
        description: 'Complete 6+ bodyweight working sets (push-ups, pull-ups, squats, or lunges).',
        focusCategory: 'bodyweight',
        targetText: '6 bodyweight sets',
        bonusNote: '+10% Bodyweight XP',
      },
      {
        id: 'ren-daily-core',
        cadence: 'daily',
        title: 'Core Control Hold',
        description: 'Log at least 2 timed plank or core stability sets.',
        focusCategory: 'bodyweight',
        targetText: '2 core sets',
        bonusNote: 'Precision bonus',
      },
      {
        id: 'ren-weekly-volume',
        cadence: 'weekly',
        title: 'Shadow Volume Mastery',
        description: 'Finish 3 bodyweight-focused workouts this week with Ren equipped.',
        focusCategory: 'bodyweight',
        targetText: '3 workouts / wk',
        bonusNote: 'Shard & XP surge',
      },
    ],
  },
  'torin-sentinel': {
    slug: 'torin-sentinel',
    disciplineTitle: 'Stone Sentinel Heavy Trials',
    greetingLine: 'Patience under load builds granite strength. Take your time and own every rep.',
    focusLabel: 'Strength · +10% Companion XP',
    tasks: [
      {
        id: 'torin-daily-legs-back',
        cadence: 'daily',
        title: 'Foundational Power Sets',
        description: 'Complete 6+ working sets targeting legs, back, or full-body strength.',
        focusCategory: 'strength',
        targetText: '6 strength sets',
        bonusNote: '+10% Strength XP',
      },
      {
        id: 'torin-weekly-pillars',
        cadence: 'weekly',
        title: 'Sentinel Consistency',
        description: 'Hit 30+ total working sets across your strength sessions this week.',
        focusCategory: 'strength',
        targetText: '30 sets / wk',
        bonusNote: 'Evolution prep',
      },
    ],
  },
  'dax-emberguard': {
    slug: 'dax-emberguard',
    disciplineTitle: 'Ember Guard Crucible',
    greetingLine: 'Turn up the intensity—every working set fuels the next gear.',
    focusLabel: 'Strength · +10% Companion XP',
    tasks: [
      {
        id: 'dax-daily-upper',
        cadence: 'daily',
        title: 'Crucible Press & Pull',
        description: 'Log 6+ strength working sets with controlled rest timers.',
        focusCategory: 'strength',
        targetText: '6 strength sets',
        bonusNote: '+10% Strength XP',
      },
      {
        id: 'dax-weekly-forge',
        cadence: 'weekly',
        title: 'Forgeheart Streak',
        description: 'Complete 3 qualified workouts with Dax equipped this week.',
        focusCategory: 'strength',
        targetText: '3 workouts / wk',
        bonusNote: 'Streak multiplier',
      },
    ],
  },
  'soren-voidrunner': {
    slug: 'soren-voidrunner',
    disciplineTitle: 'Void Runner Bodyweight Ops',
    greetingLine: 'Light on your feet, disciplined on every set. Ready to move.',
    focusLabel: 'Bodyweight · +10% Companion XP',
    tasks: [
      {
        id: 'soren-daily-agility',
        cadence: 'daily',
        title: 'Rift Bodyweight Circuit',
        description: 'Log 6+ bodyweight sets with clean form and full range of motion.',
        focusCategory: 'bodyweight',
        targetText: '6 bodyweight sets',
        bonusNote: '+10% Bodyweight XP',
      },
      {
        id: 'soren-weekly-ops',
        cadence: 'weekly',
        title: 'Voidstride Discipline',
        description: 'Stay consistent across 3 sessions this week.',
        focusCategory: 'bodyweight',
        targetText: '3 workouts / wk',
        bonusNote: 'Unlocks shards',
      },
    ],
  },
  'aria-sage': {
    slug: 'aria-sage',
    disciplineTitle: 'Tempest Sage Endurance',
    greetingLine: 'Control your breathing, keep your engine humming, and outlast the clock.',
    focusLabel: 'Cardio · +10% Companion XP',
    tasks: [
      {
        id: 'aria-daily-cardio',
        cadence: 'daily',
        title: 'Aerobic Surge',
        description: 'Log 15+ minutes of timed cardio (run, jump rope, or conditioning).',
        focusCategory: 'cardio',
        targetText: '15 cardio min',
        bonusNote: '+10% Cardio XP',
      },
      {
        id: 'aria-weekly-stamina',
        cadence: 'weekly',
        title: 'Unbroken Engine',
        description: 'Accumulate 45+ minutes of cardio conditioning this week.',
        focusCategory: 'cardio',
        targetText: '45 min / wk',
        bonusNote: 'Endurance mastery',
      },
    ],
  },
  'nyra-dawnweaver': {
    slug: 'nyra-dawnweaver',
    disciplineTitle: 'Dawn Weaver Rhythm',
    greetingLine: 'Steady rhythm creates lasting momentum. Let’s build your aura cleanly.',
    focusLabel: 'Cardio · +10% Companion XP',
    tasks: [
      {
        id: 'nyra-daily-tempo',
        cadence: 'daily',
        title: 'Daybreak Conditioning',
        description: 'Complete 15+ minutes of steady cardio or interval work.',
        focusCategory: 'cardio',
        targetText: '15 cardio min',
        bonusNote: '+10% Cardio XP',
      },
      {
        id: 'nyra-weekly-cadence',
        cadence: 'weekly',
        title: 'Solar Cadence',
        description: 'Finish 3 conditioning or hybrid workouts this week.',
        focusCategory: 'cardio',
        targetText: '3 workouts / wk',
        bonusNote: 'Shard reward',
      },
    ],
  },
  'mira-verdantscout': {
    slug: 'mira-verdantscout',
    disciplineTitle: 'Verdant Scout Mobility & Grit',
    greetingLine: 'Adapt to every movement and stay nimble—zero wasted energy today.',
    focusLabel: 'Bodyweight · +10% Companion XP',
    tasks: [
      {
        id: 'mira-daily-mobility',
        cadence: 'daily',
        title: 'Scout Bodyweight Flow',
        description: 'Complete 6+ bodyweight sets including lunges, squats, or planks.',
        focusCategory: 'bodyweight',
        targetText: '6 bodyweight sets',
        bonusNote: '+10% Bodyweight XP',
      },
      {
        id: 'mira-weekly-scout',
        cadence: 'weekly',
        title: 'Wildwood Endurance',
        description: 'Complete 3 sessions with Mira equipped this week.',
        focusCategory: 'bodyweight',
        targetText: '3 workouts / wk',
        bonusNote: 'Stage evolution progress',
      },
    ],
  },
  'elara-moonblade': {
    slug: 'elara-moonblade',
    disciplineTitle: 'Moonblade Precision',
    greetingLine: 'Precision beats ego every single time. Clean tempo, clean reps.',
    focusLabel: 'Bodyweight · +10% Companion XP',
    tasks: [
      {
        id: 'elara-daily-tempo',
        cadence: 'daily',
        title: 'Moonlit Control Sets',
        description: 'Log 6+ controlled bodyweight sets with strict rest intervals.',
        focusCategory: 'bodyweight',
        targetText: '6 bodyweight sets',
        bonusNote: '+10% Bodyweight XP',
      },
      {
        id: 'elara-weekly-blade',
        cadence: 'weekly',
        title: 'Duelist Consistency',
        description: 'Hit 30+ total working sets this week with Elara equipped.',
        focusCategory: 'bodyweight',
        targetText: '30 sets / wk',
        bonusNote: 'Evolution progress',
      },
    ],
  },
  'talia-frostoracle': {
    slug: 'talia-frostoracle',
    disciplineTitle: 'Frost Oracle Composure',
    greetingLine: 'Stay calm when your heart rate climbs—that is where rank is earned.',
    focusLabel: 'Cardio · +10% Companion XP',
    tasks: [
      {
        id: 'talia-daily-chill',
        cadence: 'daily',
        title: 'Composed Cardio Block',
        description: 'Log 15+ minutes of cardio or high-rep conditioning work.',
        focusCategory: 'cardio',
        targetText: '15 cardio min',
        bonusNote: '+10% Cardio XP',
      },
      {
        id: 'talia-weekly-oracle',
        cadence: 'weekly',
        title: 'Winter Ascendant Pace',
        description: 'Complete 3 weekly workouts without breaking your streak.',
        focusCategory: 'cardio',
        targetText: '3 workouts / wk',
        bonusNote: 'Streak & shards',
      },
    ],
  },
};

export function getCharacterQuestProfile(slug: StarterCharacterSlug): CharacterQuestProfile {
  return CHARACTER_QUEST_PROFILES[slug];
}

export interface CharacterSplitQuestsResult {
  characterSlug: StarterCharacterSlug;
  characterName: string;
  focusCategory: CharacterFocusCategory;
  profile: CharacterQuestProfile;
  /** Server-synced quests dedicated to this character or its focus discipline. */
  characterQuests: ActiveQuestItem[];
  /** Shared/global daily & weekly quests (always claimable with XP & Shards). */
  sharedQuests: ActiveQuestItem[];
  /** Character-specific daily training tasks. */
  dailyTasks: CharacterTrainingTask[];
  /** Character-specific weekly training tasks. */
  weeklyTasks: CharacterTrainingTask[];
  /** Real server-backed evolution milestone tasks if the character is owned & not maxed. */
  evolutionTasks: CharacterEvolutionTask[];
}

export function splitQuestsByCharacter(params: {
  characterSlug: StarterCharacterSlug;
  activeQuests: readonly ActiveQuestItem[];
  userCharacter?: Pick<UserCharacter, 'char_level' | 'workouts_completed' | 'current_stage'> | null;
  nextStage?: Pick<
    CharacterEvolutionStage,
    'min_char_level' | 'min_workouts_with' | 'required_shards'
  > | null;
  availableShards?: number;
}): CharacterSplitQuestsResult {
  const { characterSlug, activeQuests, userCharacter, nextStage, availableShards = 0 } = params;
  const catalogEntry =
    CHARACTER_CATALOG.find((c) => c.slug === characterSlug) ?? CHARACTER_CATALOG[0]!;
  const focusCategory = catalogEntry.focusBonus.category;
  const questProfile = getCharacterQuestProfile(characterSlug);

  const characterQuests: ActiveQuestItem[] = [];
  const sharedQuests: ActiveQuestItem[] = [];

  for (const quest of activeQuests) {
    const qCharSlug = quest.character_slug ?? null;
    const qFocus = quest.focus_category ?? null;
    const matchesExplicitSlug = qCharSlug === characterSlug;
    const matchesSlugPrefix = quest.slug.startsWith(`${characterSlug}:`);
    const matchesFocus = !qCharSlug && qFocus === focusCategory;
    const matchesRuleType =
      !qCharSlug &&
      !qFocus &&
      ((focusCategory === 'strength' && quest.rule_type === 'strength_sets') ||
        (focusCategory === 'bodyweight' && quest.rule_type === 'bodyweight_sets') ||
        (focusCategory === 'cardio' && quest.rule_type === 'cardio_minutes'));

    if (matchesExplicitSlug || matchesSlugPrefix || matchesFocus || matchesRuleType) {
      characterQuests.push(quest);
    } else if (!qCharSlug && !qFocus) {
      sharedQuests.push(quest);
    }
  }

  const evolutionTasks: CharacterEvolutionTask[] = [];
  if (userCharacter && nextStage) {
    evolutionTasks.push(
      {
        id: 'evo-level',
        label: `Reach Companion Lv. ${nextStage.min_char_level}`,
        current: userCharacter.char_level,
        target: nextStage.min_char_level,
        unit: 'Lv.',
        completed: userCharacter.char_level >= nextStage.min_char_level,
      },
      {
        id: 'evo-workouts',
        label: `Complete ${nextStage.min_workouts_with} workouts together`,
        current: userCharacter.workouts_completed,
        target: nextStage.min_workouts_with,
        unit: 'workouts',
        completed: userCharacter.workouts_completed >= nextStage.min_workouts_with,
      },
      {
        id: 'evo-shards',
        label: `Gather ${nextStage.required_shards} Training Shards`,
        current: availableShards,
        target: nextStage.required_shards,
        unit: 'shards',
        completed: availableShards >= nextStage.required_shards,
      },
    );
  }

  return {
    characterSlug,
    characterName: catalogEntry.name,
    focusCategory,
    profile: questProfile,
    characterQuests,
    sharedQuests,
    dailyTasks: questProfile.tasks.filter((t) => t.cadence === 'daily'),
    weeklyTasks: questProfile.tasks.filter((t) => t.cadence === 'weekly'),
    evolutionTasks,
  };
}
