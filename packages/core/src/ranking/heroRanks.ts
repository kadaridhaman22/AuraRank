import type { RankTier, StarterCharacterSlug } from '../schemas/common';

export interface HeroUniverseRankInfo {
  tier: RankTier;
  title: string;
  shortLabel: string;
}

export interface HeroRankSystemSpec {
  systemName: string;
  inspirationTag: string;
  tiers: Record<RankTier, { title: string; shortLabel: string }>;
}

const RANK_ORDER: readonly RankTier[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export const HERO_RANK_SYSTEMS: Record<StarterCharacterSlug, HeroRankSystemSpec> = {
  'kairo-vanguard': {
    systemName: 'Martial Form Progression',
    inspirationTag: 'Spiky-haired Z-martial artist · Base → Golden → Silver form',
    tiers: {
      E: { title: 'Base Fighter', shortLabel: 'BASE' },
      D: { title: 'Kai Burst (×2)', shortLabel: 'KAI ×2' },
      C: { title: 'Golden Form I', shortLabel: 'GOLD I' },
      B: { title: 'Golden Form II', shortLabel: 'GOLD II' },
      A: { title: 'Crimson God Flare', shortLabel: 'GOD FLARE' },
      S: { title: 'Silver Instinct', shortLabel: 'INSTINCT' },
    },
  },
  'ren-striker': {
    systemName: 'Hunter Gate Tiers',
    inspirationTag: 'Nocturnal shadow-hunter · Dark trench coat & dual daggers',
    tiers: {
      E: { title: 'E-Rank Hunter', shortLabel: 'E-RANK' },
      D: { title: 'D-Rank Awoken', shortLabel: 'D-RANK' },
      C: { title: 'C-Rank Assassin', shortLabel: 'C-RANK' },
      B: { title: 'B-Rank Phantom', shortLabel: 'B-RANK' },
      A: { title: 'A-Rank Guild Ace', shortLabel: 'A-RANK' },
      S: { title: 'S-Rank Shadow Monarch', shortLabel: 'S-MONARCH' },
    },
  },
  'torin-sentinel': {
    systemName: 'Physical Restraint Grades',
    inspirationTag: 'Shredded zero-curse titan · Fitted black tee & white pants',
    tiers: {
      E: { title: 'Grade 4 Vessel', shortLabel: 'GRADE 4' },
      D: { title: 'Grade 3 Heavy', shortLabel: 'GRADE 3' },
      C: { title: 'Grade 2 Breaker', shortLabel: 'GRADE 2' },
      B: { title: 'Grade 1 Slayer', shortLabel: 'GRADE 1' },
      A: { title: 'Special Grade Body', shortLabel: 'SPECIAL' },
      S: { title: 'Zero-Limit Apex', shortLabel: 'ZERO-LIMIT' },
    },
  },
  'dax-emberguard': {
    systemName: 'Gear Liberation Tiers',
    inspirationTag: 'Woven-hat elastic brawler · Steam coils → White Sun form',
    tiers: {
      E: { title: 'Rookie Brawler', shortLabel: 'ROOKIE' },
      D: { title: 'Gear 2 Steam', shortLabel: 'GEAR 2' },
      C: { title: 'Gear 3 Titan', shortLabel: 'GEAR 3' },
      B: { title: 'Bound Armor Form', shortLabel: 'BOUND' },
      A: { title: 'Conqueror Surge', shortLabel: 'SURGE' },
      S: { title: 'White Sun Form', shortLabel: 'SUN FORM' },
    },
  },
  'soren-voidrunner': {
    systemName: 'Shinobi Rank Path',
    inspirationTag: 'Blond spiky ninja runner · Orange-black suit → Golden cloak',
    tiers: {
      E: { title: 'Academy Cadet', shortLabel: 'CADET' },
      D: { title: 'Genin Runner', shortLabel: 'GENIN' },
      C: { title: 'Chunin Tactician', shortLabel: 'CHUNIN' },
      B: { title: 'Jonin Elite', shortLabel: 'JONIN' },
      A: { title: 'Sage Master', shortLabel: 'SAGE' },
      S: { title: 'Kage Apex', shortLabel: 'KAGE' },
    },
  },
  'aria-sage': {
    systemName: 'Stealth Thunder Divisions',
    inspirationTag: 'Athletic thunder sprinter · High violet ponytail',
    tiers: {
      E: { title: 'Unseated Runner', shortLabel: 'UNSEATED' },
      D: { title: 'Stealth Flash', shortLabel: 'FLASH' },
      C: { title: 'Vice-Captain', shortLabel: 'VICE-CAPT' },
      B: { title: 'Squad Captain', shortLabel: 'CAPTAIN' },
      A: { title: 'Raijin Tempest', shortLabel: 'RAIJIN' },
      S: { title: 'Thunder Goddess', shortLabel: 'GODDESS' },
    },
  },
  'nyra-dawnweaver': {
    systemName: 'Guild Fencer Ranks',
    inspirationTag: 'Golden-blond hunter swordswoman · Crisp white-gold coat',
    tiers: {
      E: { title: 'E-Rank Initiate', shortLabel: 'E-RANK' },
      D: { title: 'D-Rank Fencer', shortLabel: 'D-RANK' },
      C: { title: 'C-Rank Duelist', shortLabel: 'C-RANK' },
      B: { title: 'B-Rank Vanguard', shortLabel: 'B-RANK' },
      A: { title: 'A-Rank Golden Blade', shortLabel: 'A-RANK' },
      S: { title: 'S-Rank Solar Monarch', shortLabel: 'S-SOLAR' },
    },
  },
  'mira-verdantscout': {
    systemName: 'Survey Regiments',
    inspirationTag: 'Crimson-scarf calisthenics scout · Olive jacket & dual blades',
    tiers: {
      E: { title: 'Cadet Trainee', shortLabel: 'CADET' },
      D: { title: 'Garrison Scout', shortLabel: 'GARRISON' },
      C: { title: 'Survey Vanguard', shortLabel: 'SURVEY' },
      B: { title: 'Squad Leader', shortLabel: 'LEADER' },
      A: { title: 'Elite Blade Ace', shortLabel: 'ACE' },
      S: { title: "Humanity's Shield", shortLabel: 'APEX' },
    },
  },
  'elara-moonblade': {
    systemName: 'Crimson Assassin Tiers',
    inspirationTag: 'Sleek dark-haired acrobat duelist · Twin golden stilettos',
    tiers: {
      E: { title: 'Apprentice Rose', shortLabel: 'NOVICE' },
      D: { title: 'Night Operative', shortLabel: 'OPERATIVE' },
      C: { title: 'Crimson Duelist', shortLabel: 'CRIMSON' },
      B: { title: 'Royal Thorn', shortLabel: 'THORN' },
      A: { title: 'Phantom Duchess', shortLabel: 'PHANTOM' },
      S: { title: 'Moon Sovereign', shortLabel: 'SOVEREIGN' },
    },
  },
  'talia-frostoracle': {
    systemName: 'Imperial Cryo Command',
    inspirationTag: 'Tall ice-blue commander · White & navy high-collar coat',
    tiers: {
      E: { title: 'Frost Officer', shortLabel: 'OFFICER' },
      D: { title: 'Brigade Captain', shortLabel: 'CAPTAIN' },
      C: { title: 'Cryo Commander', shortLabel: 'COMMANDER' },
      B: { title: 'High General', shortLabel: 'GENERAL' },
      A: { title: 'Blizzard Empress', shortLabel: 'EMPRESS' },
      S: { title: 'Absolute Zero', shortLabel: 'ZERO' },
    },
  },
};

export function getHeroRankSystem(slug: StarterCharacterSlug): HeroRankSystemSpec {
  return HERO_RANK_SYSTEMS[slug];
}

export function getHeroRankInfo(slug: StarterCharacterSlug, tier: RankTier): HeroUniverseRankInfo {
  const sys = HERO_RANK_SYSTEMS[slug];
  const entry = sys.tiers[tier];
  return {
    tier,
    title: entry.title,
    shortLabel: entry.shortLabel,
  };
}

export function getHeroRankLadder(slug: StarterCharacterSlug): HeroUniverseRankInfo[] {
  const sys = HERO_RANK_SYSTEMS[slug];
  return RANK_ORDER.map((tier) => ({
    tier,
    title: sys.tiers[tier].title,
    shortLabel: sys.tiers[tier].shortLabel,
  }));
}
