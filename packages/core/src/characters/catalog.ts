import type { CharacterArchetype, CharacterRarity } from '../schemas/character';
import type { StarterCharacterSlug } from '../schemas/common';

export type CharacterGender = 'male' | 'female';
export type CharacterFocusCategory = 'strength' | 'bodyweight' | 'cardio';

export interface CharacterFocusBonus {
  category: CharacterFocusCategory;
  charXpBonusPct: number;
}

export interface CharacterStageCatalogEntry {
  stageNumber: 1 | 2 | 3;
  title: string;
  assetKey: string;
}

export interface CharacterCatalogEntry {
  slug: StarterCharacterSlug;
  name: string;
  gender: CharacterGender;
  archetype: CharacterArchetype;
  rarity: CharacterRarity;
  focusBonus: CharacterFocusBonus;
  lore: string;
  stages: readonly [
    CharacterStageCatalogEntry & { stageNumber: 1 },
    CharacterStageCatalogEntry & { stageNumber: 2 },
    CharacterStageCatalogEntry & { stageNumber: 3 },
  ];
}

/**
 * Product character metadata lives separately from workout templates and workout
 * execution. Names and descriptions remain provisional until product approval.
 */
export const CHARACTER_CATALOG = [
  {
    slug: 'kairo-vanguard',
    name: 'Kairo, Iron Vanguard',
    gender: 'male',
    archetype: 'vanguard',
    rarity: 'common',
    focusBonus: { category: 'strength', charXpBonusPct: 10 },
    lore: 'A disciplined frontline breaker forged in relentless strength trials.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'kairo_stage_1' },
      { stageNumber: 2, title: 'Steel Warden', assetKey: 'kairo_stage_2' },
      { stageNumber: 3, title: 'Titan Sovereign', assetKey: 'kairo_stage_3' },
    ],
  },
  {
    slug: 'ren-striker',
    name: 'Ren, Shadow Striker',
    gender: 'male',
    archetype: 'striker',
    rarity: 'common',
    focusBonus: { category: 'bodyweight', charXpBonusPct: 10 },
    lore: 'An agile street-calisthenics hunter who turns bodyweight mastery into speed.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'ren_stage_1' },
      { stageNumber: 2, title: 'Phantom Dash', assetKey: 'ren_stage_2' },
      { stageNumber: 3, title: 'Eclipse Blade', assetKey: 'ren_stage_3' },
    ],
  },
  {
    slug: 'torin-sentinel',
    name: 'Torin, Stone Sentinel',
    gender: 'male',
    archetype: 'vanguard',
    rarity: 'common',
    focusBonus: { category: 'strength', charXpBonusPct: 10 },
    lore: 'A steadfast guardian known for patience, resilience, and measured force.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'torin_stage_1' },
      { stageNumber: 2, title: 'Granite Bulwark', assetKey: 'torin_stage_2' },
      { stageNumber: 3, title: 'Mountain Bastion', assetKey: 'torin_stage_3' },
    ],
  },
  {
    slug: 'dax-emberguard',
    name: 'Dax, Ember Guard',
    gender: 'male',
    archetype: 'vanguard',
    rarity: 'common',
    focusBonus: { category: 'strength', charXpBonusPct: 10 },
    lore: 'A bold protector whose steady resolve burns brighter under pressure.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'dax_stage_1' },
      { stageNumber: 2, title: 'Cinder Guard', assetKey: 'dax_stage_2' },
      { stageNumber: 3, title: 'Forgeheart Sentinel', assetKey: 'dax_stage_3' },
    ],
  },
  {
    slug: 'soren-voidrunner',
    name: 'Soren, Void Runner',
    gender: 'male',
    archetype: 'striker',
    rarity: 'common',
    focusBonus: { category: 'bodyweight', charXpBonusPct: 10 },
    lore: 'A focused scout who moves through danger with quiet precision.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'soren_stage_1' },
      { stageNumber: 2, title: 'Rift Runner', assetKey: 'soren_stage_2' },
      { stageNumber: 3, title: 'Voidstride Ace', assetKey: 'soren_stage_3' },
    ],
  },
  {
    slug: 'aria-sage',
    name: 'Aria, Tempest Sage',
    gender: 'female',
    archetype: 'sage',
    rarity: 'common',
    focusBonus: { category: 'cardio', charXpBonusPct: 10 },
    lore: 'An endurance specialist whose stamina keeps the aura burning past exhaustion.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'aria_stage_1' },
      { stageNumber: 2, title: 'Gale Channeler', assetKey: 'aria_stage_2' },
      { stageNumber: 3, title: 'Astral Tempest', assetKey: 'aria_stage_3' },
    ],
  },
  {
    slug: 'nyra-dawnweaver',
    name: 'Nyra, Dawn Weaver',
    gender: 'female',
    archetype: 'sage',
    rarity: 'common',
    focusBonus: { category: 'cardio', charXpBonusPct: 10 },
    lore: 'A calm guide who turns renewed focus into a steady source of strength.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'nyra_stage_1' },
      { stageNumber: 2, title: 'Daybreak Keeper', assetKey: 'nyra_stage_2' },
      { stageNumber: 3, title: 'Solar Oracle', assetKey: 'nyra_stage_3' },
    ],
  },
  {
    slug: 'mira-verdantscout',
    name: 'Mira, Verdant Scout',
    gender: 'female',
    archetype: 'striker',
    rarity: 'common',
    focusBonus: { category: 'bodyweight', charXpBonusPct: 10 },
    lore: 'A resourceful pathfinder who adapts quickly and never wastes a movement.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'mira_stage_1' },
      { stageNumber: 2, title: 'Wildwood Scout', assetKey: 'mira_stage_2' },
      { stageNumber: 3, title: 'Verdant Warden', assetKey: 'mira_stage_3' },
    ],
  },
  {
    slug: 'elara-moonblade',
    name: 'Elara, Moonblade',
    gender: 'female',
    archetype: 'striker',
    rarity: 'common',
    focusBonus: { category: 'bodyweight', charXpBonusPct: 10 },
    lore: 'A deliberate duelist whose poise turns precise timing into momentum.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'elara_stage_1' },
      { stageNumber: 2, title: 'Moonlit Duelist', assetKey: 'elara_stage_2' },
      { stageNumber: 3, title: 'Starfall Blade', assetKey: 'elara_stage_3' },
    ],
  },
  {
    slug: 'talia-frostoracle',
    name: 'Talia, Frost Oracle',
    gender: 'female',
    archetype: 'sage',
    rarity: 'common',
    focusBonus: { category: 'cardio', charXpBonusPct: 10 },
    lore: 'A clear-eyed tactician who stays composed when the challenge intensifies.',
    stages: [
      { stageNumber: 1, title: 'Initiate', assetKey: 'talia_stage_1' },
      { stageNumber: 2, title: 'Frost Seer', assetKey: 'talia_stage_2' },
      { stageNumber: 3, title: 'Winter Ascendant', assetKey: 'talia_stage_3' },
    ],
  },
] as const satisfies readonly CharacterCatalogEntry[];

export const CHARACTER_STAGE_ASSET_KEYS = CHARACTER_CATALOG.flatMap((character) =>
  character.stages.map((stage) => stage.assetKey),
);

export const DEFAULT_EVOLUTION_REQUIREMENTS = {
  1: { minLevel: 1, minWorkouts: 0, requiredShards: 0, tierLabel: 'Standard (Unlocked)' },
  2: { minLevel: 5, minWorkouts: 6, requiredShards: 75, tierLabel: 'Motivating Gym Goal' },
  3: { minLevel: 35, minWorkouts: 60, requiredShards: 800, tierLabel: 'Elite Gym Mastery' },
} as const;
