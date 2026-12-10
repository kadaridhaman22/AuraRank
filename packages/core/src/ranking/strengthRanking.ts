import { CHARACTER_CATALOG } from '../characters/catalog';
import { getHeroRankInfo, getHeroRankSystem } from './heroRanks';
import type { ExperienceLevel, RankTier, StarterCharacterSlug } from '../schemas/common';
import type {
  AgeBracket,
  GymSplitPreset,
  HeroComparisonEntry,
  LiftCategory,
  LiftPrBreakdown,
  SplitDayPlan,
  StrengthAssessmentInput,
  StrengthAssessmentResult,
  WeekdayKey,
  WeightCategory,
} from '../schemas/ranking';

export interface WeightCategoryInfo {
  category: WeightCategory;
  label: string;
  rangeLabel: string;
  allometricAnchorKg: number;
}

export interface AgeBracketInfo {
  bracket: AgeBracket;
  label: string;
  multiplier: number;
}

export const SPLIT_FOCUS_CHOICES = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Push',
  'Pull',
  'Upper',
  'Lower',
  'Full Body',
  'Cardio & Core',
  'Rest',
] as const;

export const GYM_SPLIT_PRESETS: Record<
  GymSplitPreset,
  { label: string; description: string; schedule: SplitDayPlan[] }
> = {
  ppl: {
    label: 'Push / Pull / Legs',
    description: 'Classic 3-6 day bodybuilding & strength rotation',
    schedule: [
      { day: 'mon', focus: 'Push' },
      { day: 'tue', focus: 'Pull' },
      { day: 'wed', focus: 'Legs' },
      { day: 'thu', focus: 'Push' },
      { day: 'fri', focus: 'Pull' },
      { day: 'sat', focus: 'Legs' },
      { day: 'sun', focus: 'Rest' },
    ],
  },
  bro_split: {
    label: 'Muscle Split (Chest / Back / Legs)',
    description: 'Dedicated daily muscle group focus for Chest & Back PRs',
    schedule: [
      { day: 'mon', focus: 'Chest' },
      { day: 'tue', focus: 'Back' },
      { day: 'wed', focus: 'Shoulders' },
      { day: 'thu', focus: 'Legs' },
      { day: 'fri', focus: 'Arms' },
      { day: 'sat', focus: 'Cardio & Core' },
      { day: 'sun', focus: 'Rest' },
    ],
  },
  upper_lower: {
    label: 'Upper / Lower',
    description: '4 balanced strength sessions + recovery days',
    schedule: [
      { day: 'mon', focus: 'Upper' },
      { day: 'tue', focus: 'Lower' },
      { day: 'wed', focus: 'Rest' },
      { day: 'thu', focus: 'Upper' },
      { day: 'fri', focus: 'Lower' },
      { day: 'sat', focus: 'Cardio & Core' },
      { day: 'sun', focus: 'Rest' },
    ],
  },
  full_body: {
    label: 'Full Body',
    description: '3 compound strength days ideal for beginners',
    schedule: [
      { day: 'mon', focus: 'Full Body' },
      { day: 'tue', focus: 'Rest' },
      { day: 'wed', focus: 'Full Body' },
      { day: 'thu', focus: 'Rest' },
      { day: 'fri', focus: 'Full Body' },
      { day: 'sat', focus: 'Cardio & Core' },
      { day: 'sun', focus: 'Rest' },
    ],
  },
  custom: {
    label: 'Custom Day-by-Day',
    description: 'Tap any weekday below to set your own gym split',
    schedule: [
      { day: 'mon', focus: 'Chest' },
      { day: 'tue', focus: 'Back' },
      { day: 'wed', focus: 'Rest' },
      { day: 'thu', focus: 'Legs' },
      { day: 'fri', focus: 'Shoulders' },
      { day: 'sat', focus: 'Arms' },
      { day: 'sun', focus: 'Rest' },
    ],
  },
};

export const LIFT_METADATA: Record<
  LiftCategory,
  { label: string; exampleCue: string; referenceBWRatioForBRank: number }
> = {
  chest: {
    label: 'Chest PR (Bench Press)',
    exampleCue: 'Flat Bench / Machine Chest Press',
    referenceBWRatioForBRank: 1.15,
  },
  back: {
    label: 'Back PR (Deadlift / Heavy Row)',
    exampleCue: 'Deadlift / Weighted Pull / Barbell Row',
    referenceBWRatioForBRank: 1.55,
  },
  legs: {
    label: 'Legs PR (Squat)',
    exampleCue: 'Back Squat / Hack Squat',
    referenceBWRatioForBRank: 1.45,
  },
  shoulders: {
    label: 'Shoulders PR (OHP)',
    exampleCue: 'Standing or Seated Overhead Press',
    referenceBWRatioForBRank: 0.72,
  },
};

interface HeroBenchmarkSpec {
  primaryLift: LiftCategory;
  stageThresholds: readonly [number, number, number];
  archetypeNote: string;
}

const HERO_BENCHMARK_SPECS: Record<StarterCharacterSlug, HeroBenchmarkSpec> = {
  'kairo-vanguard': {
    primaryLift: 'chest',
    stageThresholds: [180, 470, 780],
    archetypeNote: 'Explosive martial chest & full-body power output',
  },
  'ren-striker': {
    primaryLift: 'back',
    stageThresholds: [170, 450, 760],
    archetypeNote: 'Razor-lean bodyweight-to-strength hunter efficiency',
  },
  'torin-sentinel': {
    primaryLift: 'back',
    stageThresholds: [210, 520, 840],
    archetypeNote: 'Peak physical power & dominant back/squat strength',
  },
  'dax-emberguard': {
    primaryLift: 'chest',
    stageThresholds: [175, 460, 770],
    archetypeNote: 'Relentless high-output pressing & stamina surge',
  },
  'soren-voidrunner': {
    primaryLift: 'legs',
    stageThresholds: [165, 440, 740],
    archetypeNote: 'High-speed leg drive & conditioning balance',
  },
  'aria-sage': {
    primaryLift: 'legs',
    stageThresholds: [160, 430, 730],
    archetypeNote: 'Sprint power & explosive lower-body stamina',
  },
  'nyra-dawnweaver': {
    primaryLift: 'shoulders',
    stageThresholds: [170, 445, 750],
    archetypeNote: 'Precision upper-body control & balanced blade poise',
  },
  'mira-verdantscout': {
    primaryLift: 'back',
    stageThresholds: [175, 465, 775],
    archetypeNote: 'Pound-for-pound pulling & core calisthenics mastery',
  },
  'elara-moonblade': {
    primaryLift: 'legs',
    stageThresholds: [165, 440, 745],
    archetypeNote: 'Acrobatic lower-body torque & strike speed',
  },
  'talia-frostoracle': {
    primaryLift: 'shoulders',
    stageThresholds: [180, 460, 765],
    archetypeNote: 'Composed all-round command across every compound lift',
  },
};

export function classifyBodyweight(bodyweightKg: number): WeightCategoryInfo {
  if (bodyweightKg < 60) {
    return {
      category: 'feather',
      label: 'Featherweight (< 60 kg)',
      rangeLabel: '< 60 kg',
      allometricAnchorKg: 75,
    };
  }
  if (bodyweightKg < 70) {
    return {
      category: 'light',
      label: 'Lightweight (60–69.9 kg)',
      rangeLabel: '60–70 kg',
      allometricAnchorKg: 75,
    };
  }
  if (bodyweightKg < 80) {
    return {
      category: 'middle',
      label: 'Middleweight (70–79.9 kg)',
      rangeLabel: '70–80 kg',
      allometricAnchorKg: 75,
    };
  }
  if (bodyweightKg < 90) {
    return {
      category: 'cruiser',
      label: 'Cruiserweight (80–89.9 kg)',
      rangeLabel: '80–90 kg',
      allometricAnchorKg: 75,
    };
  }
  return {
    category: 'heavy',
    label: 'Heavyweight (90+ kg)',
    rangeLabel: '90+ kg',
    allometricAnchorKg: 75,
  };
}

export function classifyAge(age: number): AgeBracketInfo {
  if (age < 18) {
    return { bracket: 'teen', label: 'Youth (13–17)', multiplier: 1.08 };
  }
  if (age < 40) {
    return { bracket: 'prime', label: 'Prime (18–39)', multiplier: 1.0 };
  }
  if (age < 50) {
    return { bracket: 'masters_40', label: 'Masters I (40–49)', multiplier: 1.08 };
  }
  return { bracket: 'masters_50', label: 'Masters II (50+)', multiplier: 1.18 };
}

export function estimateOneRepMaxKg(weightKg: number, reps = 1): number {
  if (weightKg <= 0) return 0;
  const safeReps = Math.max(Math.round(reps), 1);
  if (safeReps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + safeReps / 30) * 10) / 10;
}

export function rankTierForPowerScore(powerScore: number): RankTier {
  if (powerScore >= 880) return 'S';
  if (powerScore >= 720) return 'A';
  if (powerScore >= 560) return 'B';
  if (powerScore >= 400) return 'C';
  if (powerScore >= 230) return 'D';
  return 'E';
}

export function titleForRankTier(tier: RankTier, hasLiftPrs: boolean): string {
  switch (tier) {
    case 'S':
      return 'S-Rank · Apex Sovereign';
    case 'A':
      return 'A-Rank · Elite Master';
    case 'B':
      return 'B-Rank · High Vanguard';
    case 'C':
      return hasLiftPrs ? 'C-Rank · Seasoned Challenger' : 'C-Rank · Advanced Baseline';
    case 'D':
      return hasLiftPrs ? 'D-Rank · Iron Rising' : 'D-Rank · Intermediate Baseline';
    default:
      return hasLiftPrs ? 'E-Rank · Starting Initiate' : 'E-Rank · Beginner Baseline';
  }
}

export function evaluateStartingRank(params: {
  experienceLevel: ExperienceLevel;
  bodyweightKg: number;
  age: number;
}): {
  startingRankTier: RankTier;
  startingRankLabel: string;
  baselinePowerScore: number;
  weightInfo: WeightCategoryInfo;
  ageInfo: AgeBracketInfo;
  experienceNote: string;
} {
  const weightInfo = classifyBodyweight(params.bodyweightKg);
  const ageInfo = classifyAge(params.age);

  if (params.experienceLevel === 'advanced') {
    return {
      startingRankTier: 'C',
      startingRankLabel: 'C-Rank · Starting Veteran (Advanced)',
      baselinePowerScore: 420,
      weightInfo,
      ageInfo,
      experienceNote: `Advanced lifter in ${weightInfo.label} (${ageInfo.label}) — log Chest & Back PRs to calibrate up through B, A, or S Rank.`,
    };
  }

  if (params.experienceLevel === 'intermediate') {
    return {
      startingRankTier: 'D',
      startingRankLabel: 'D-Rank · Starting Contender (Intermediate)',
      baselinePowerScore: 260,
      weightInfo,
      ageInfo,
      experienceNote: `Intermediate lifter in ${weightInfo.label} (${ageInfo.label}) — log your Chest & Back PRs to calibrate your exact Rank Tier.`,
    };
  }

  return {
    startingRankTier: 'E',
    startingRankLabel: 'E-Rank · Beginner Starting Rank',
    baselinePowerScore: 140,
    weightInfo,
    ageInfo,
    experienceNote: `Beginner in ${weightInfo.label} (${ageInfo.label}) — starts at E-Rank with a +5% novice calibration bonus once you enter your lift PRs.`,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getAllometricWeightFactor(bodyweightKg: number, anchorKg: number): number {
  return clamp(Math.pow(bodyweightKg / anchorKg, 0.28), 0.9, 1.15);
}

function getExperienceCalibrationBonus(experienceLevel: ExperienceLevel): number {
  if (experienceLevel === 'beginner') return 1.05;
  if (experienceLevel === 'intermediate') return 1.02;
  return 1.0;
}

function nextPowerThresholdForTier(tier: RankTier): number | null {
  switch (tier) {
    case 'E':
      return 230;
    case 'D':
      return 400;
    case 'C':
      return 560;
    case 'B':
      return 720;
    case 'A':
      return 880;
    case 'S':
      return null;
  }
}

export function evaluateLiftRankAndHeroComparison(
  input: Pick<
    StrengthAssessmentInput,
    'experienceLevel' | 'bodyweightKg' | 'age' | 'prs' | 'activeCharacterSlug'
  >,
): StrengthAssessmentResult {
  const baseline = evaluateStartingRank({
    experienceLevel: input.experienceLevel,
    bodyweightKg: input.bodyweightKg,
    age: input.age,
  });

  const weightFactor = getAllometricWeightFactor(
    input.bodyweightKg,
    baseline.weightInfo.allometricAnchorKg,
  );
  const experienceBonus = getExperienceCalibrationBonus(input.experienceLevel);
  const combinedMultiplier = weightFactor * baseline.ageInfo.multiplier * experienceBonus;

  const prsMap = input.prs ?? {};
  const liftOrder: LiftCategory[] = ['chest', 'back', 'legs', 'shoulders'];
  const liftBreakdowns: LiftPrBreakdown[] = [];

  for (const lift of liftOrder) {
    const entry: { weightKg: number; reps?: number } | undefined = prsMap[lift];
    if (!entry || entry.weightKg <= 0) continue;

    const meta = LIFT_METADATA[lift];
    const reps = Math.max(Math.round(entry.reps ?? 1), 1);
    const e1Rm = estimateOneRepMaxKg(entry.weightKg, reps);
    const rawRatio = e1Rm / input.bodyweightKg;
    const adjustedRatio = rawRatio * combinedMultiplier;
    const powerScore = Math.round(
      clamp((adjustedRatio / meta.referenceBWRatioForBRank) * 600, 40, 1100),
    );
    const liftTier = rankTierForPowerScore(powerScore);
    const nextPower = nextPowerThresholdForTier(liftTier);
    const nextTierTargetKg =
      nextPower === null
        ? null
        : Math.ceil(
            ((nextPower / 600) * meta.referenceBWRatioForBRank * input.bodyweightKg) /
              combinedMultiplier,
          );

    liftBreakdowns.push({
      lift,
      label: meta.label,
      weightKg: entry.weightKg,
      reps,
      estimated1RmKg: e1Rm,
      bodyweightRatio: Math.round(rawRatio * 100) / 100,
      rankTier: liftTier,
      powerScore,
      nextTierTargetKg,
    });
  }

  const hasLiftPrs = liftBreakdowns.length > 0;
  const totalPowerScore = hasLiftPrs
    ? Math.round(
        liftBreakdowns.reduce((sum, item) => sum + item.powerScore, 0) / liftBreakdowns.length,
      )
    : baseline.baselinePowerScore;

  const calibratedRankTier = hasLiftPrs
    ? rankTierForPowerScore(totalPowerScore)
    : baseline.startingRankTier;

  const activeHeroRankInfo = input.activeCharacterSlug
    ? getHeroRankInfo(input.activeCharacterSlug, calibratedRankTier)
    : null;
  const calibratedRankTitle = activeHeroRankInfo
    ? `${activeHeroRankInfo.title}`
    : titleForRankTier(calibratedRankTier, hasLiftPrs);

  const heroComparisons: HeroComparisonEntry[] = CHARACTER_CATALOG.map((hero) => {
    const spec = HERO_BENCHMARK_SPECS[hero.slug];
    const rankSys = getHeroRankSystem(hero.slug);
    const heroRank = getHeroRankInfo(hero.slug, calibratedRankTier);
    const [s1Threshold, s2Threshold, s3Threshold] = spec.stageThresholds;

    let matchedStage: 1 | 2 | 3 = 1;
    let relation: HeroComparisonEntry['relation'] = 'chasing';
    let nextStageTitle: string | null = hero.stages[1].title;
    let nextStagePowerRequired: number | null = s2Threshold;

    if (totalPowerScore >= s3Threshold) {
      matchedStage = 3;
      relation = 'surpassed';
      nextStageTitle = null;
      nextStagePowerRequired = null;
    } else if (totalPowerScore >= s2Threshold) {
      matchedStage = 2;
      relation = 'matched';
      nextStageTitle = hero.stages[2].title;
      nextStagePowerRequired = s3Threshold;
    } else if (totalPowerScore >= s1Threshold) {
      matchedStage = 1;
      relation = 'matched';
      nextStageTitle = hero.stages[1].title;
      nextStagePowerRequired = s2Threshold;
    } else {
      matchedStage = 1;
      relation = 'chasing';
      nextStageTitle = hero.stages[1].title;
      nextStagePowerRequired = s2Threshold;
    }

    const matchedStageObj = hero.stages[matchedStage - 1] ?? hero.stages[0];
    const primaryLiftScore =
      liftBreakdowns.find((item) => item.lift === spec.primaryLift)?.powerScore ?? totalPowerScore;
    const distanceFromStage2 = Math.abs(totalPowerScore - s2Threshold);
    const compatibilityScore = Math.max(
      Math.round(100 - distanceFromStage2 * 0.12 + (primaryLiftScore >= totalPowerScore ? 8 : 0)),
      1,
    );

    let summary: string;
    if (!hasLiftPrs) {
      summary = `At ${baseline.weightInfo.rangeLabel} (${baseline.startingRankTier}-Rank baseline), enter your Chest & Back PRs to test ${hero.name} Stage 2 (${hero.stages[1].title}, ${s2Threshold} Power).`;
    } else if (matchedStage === 3) {
      summary = `Peak match! Your ${totalPowerScore} Power matches ${hero.name} Stage 3 (${hero.stages[2].title}).`;
    } else {
      const gap = (nextStagePowerRequired ?? s2Threshold) - totalPowerScore;
      summary = `Matches Stage ${matchedStage} (${matchedStageObj.title}) — +${Math.max(gap, 1)} Power unlocks ${nextStageTitle}.`;
    }

    return {
      slug: hero.slug,
      name: hero.name,
      matchedStage,
      matchedStageTitle: matchedStageObj.title,
      nextStageTitle,
      nextStagePowerRequired,
      stage3PowerRequired: s3Threshold,
      compatibilityScore,
      relation,
      heroRankTitle: heroRank.title,
      heroRankShortLabel: heroRank.shortLabel,
      inspirationTag: rankSys.inspirationTag,
      summary,
    };
  });

  const activeHeroComparison = input.activeCharacterSlug
    ? (heroComparisons.find((h) => h.slug === input.activeCharacterSlug) ?? null)
    : null;

  const sortedByFit = [...heroComparisons].sort(
    (a, b) => b.compatibilityScore - a.compatibilityScore,
  );
  const closestHeroMatch = activeHeroComparison ?? sortedByFit[0]!;

  return {
    startingRankTier: baseline.startingRankTier,
    startingRankLabel: baseline.startingRankLabel,
    calibratedRankTier,
    calibratedRankTitle,
    hasLiftPrs,
    powerScore: totalPowerScore,
    weightCategory: baseline.weightInfo.category,
    weightCategoryLabel: baseline.weightInfo.label,
    ageBracket: baseline.ageInfo.bracket,
    ageBracketLabel: baseline.ageInfo.label,
    experienceNote: baseline.experienceNote,
    liftBreakdowns,
    activeHeroComparison,
    closestHeroMatch,
    heroComparisons,
  };
}

export function getTodaySplitFocus(
  schedule: readonly SplitDayPlan[],
  date: Date = new Date(),
): { day: WeekdayKey; focus: string } {
  const keys: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const day = keys[date.getDay()] ?? 'mon';
  const entry = schedule.find((item) => item.day === day);
  return {
    day,
    focus: entry?.focus ?? 'Training',
  };
}
