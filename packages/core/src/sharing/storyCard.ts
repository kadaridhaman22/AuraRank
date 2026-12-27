import { CHARACTER_CATALOG } from '../characters/catalog';
import { getHeroRankInfo } from '../ranking/heroRanks';
import { summarizeWorkoutSets } from '../workout/workoutDetail';
import type { RankTier, StarterCharacterSlug } from '../schemas/common';
import type { LiftPrBreakdown, SavedStrengthAssessment } from '../schemas/ranking';
import type { WorkoutSession, WorkoutSetRecord } from '../schemas/workout';

export type StoryCardTheme = 'cobalt' | 'crimson' | 'gold';
export type StoryCardMode = 'rank' | 'workout';

export interface StoryWorkoutSummaryInput {
  title: string;
  durationSeconds: number;
  exerciseCount: number;
  completedSets: number;
  workingSets: number;
  totalVolumeKg: number;
  xpAwarded: number;
  accountLevel: number;
  rankTier: RankTier;
  streakWeeks: number;
  prsHit: number;
}

export interface StoryCardStatItem {
  label: string;
  value: string;
}

export interface StoryCardModel {
  mode: StoryCardMode;
  theme: StoryCardTheme;
  username: string;
  heroName: string;
  heroSlug: StarterCharacterSlug;
  stageNumber: 1 | 2 | 3;
  stageTitle: string;
  assetKey: string;
  rankTier: RankTier;
  rankBadgeLabel: string;
  headline: string;
  subheadline: string;
  badges: string[];
  stats: StoryCardStatItem[];
  liftRows: Array<{ label: string; value: string; rankTier: RankTier }>;
  footerTag: string;
}

function formatDurationShort(totalSeconds: number): string {
  const safe = Math.max(Math.floor(totalSeconds), 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function buildStoryCardModel(params: {
  mode: StoryCardMode;
  theme: StoryCardTheme;
  username: string;
  accountLevel: number;
  accountRankTier: RankTier;
  streakWeeks: number;
  heroSlug?: StarterCharacterSlug;
  heroStageNumber?: number;
  bodyweightKg?: number | null;
  hideExactBodyweight?: boolean;
  assessment?: SavedStrengthAssessment | null;
  workout?: StoryWorkoutSummaryInput | null;
}): StoryCardModel {
  const resolvedSlug: StarterCharacterSlug =
    params.heroSlug ??
    params.assessment?.input.activeCharacterSlug ??
    'kairo-vanguard';

  const hero =
    CHARACTER_CATALOG.find((c) => c.slug === resolvedSlug) ?? CHARACTER_CATALOG[0]!;

  const clampedStageNumber: 1 | 2 | 3 =
    params.heroStageNumber === 3
      ? 3
      : params.heroStageNumber === 2
        ? 2
        : params.heroStageNumber === 1
          ? 1
          : (params.assessment?.result.activeHeroComparison?.matchedStage ??
            params.assessment?.result.closestHeroMatch.matchedStage ??
            1);

  const stage = hero.stages[clampedStageNumber - 1] ?? hero.stages[0];

  if (params.mode === 'workout' && params.workout) {
    const w = params.workout;
    const workoutHeroRank = getHeroRankInfo(hero.slug, w.rankTier);
    const stats: StoryCardStatItem[] = [
      { label: 'XP EARNED', value: `+${w.xpAwarded}` },
      { label: 'ACTIVE TIME', value: formatDurationShort(w.durationSeconds) },
      { label: 'WORKING SETS', value: String(w.workingSets) },
      {
        label: w.totalVolumeKg > 0 ? 'VOLUME' : 'EXERCISES',
        value: w.totalVolumeKg > 0 ? `${w.totalVolumeKg} kg` : String(w.exerciseCount),
      },
    ];

    const badges = [`LV. ${w.accountLevel}`, `${w.streakWeeks}W STREAK`];
    if (w.prsHit > 0) {
      badges.push(`${w.prsHit} PR${w.prsHit > 1 ? 'S' : ''}`);
    }

    return {
      mode: 'workout',
      theme: params.theme,
      username: params.username,
      heroName: hero.name,
      heroSlug: hero.slug,
      stageNumber: clampedStageNumber,
      stageTitle: stage.title,
      assetKey: stage.assetKey,
      rankTier: w.rankTier,
      rankBadgeLabel: workoutHeroRank.shortLabel,
      headline: w.title,
      subheadline: `Gate Cleared · ${hero.name} (${stage.title})`,
      badges,
      stats,
      liftRows: [],
      footerTag: 'TRAINED ON AURARANK',
    };
  }

  const assessmentResult = params.assessment?.result ?? null;
  const rankTier = assessmentResult?.calibratedRankTier ?? params.accountRankTier;
  const heroRank = getHeroRankInfo(hero.slug, rankTier);
  const effectiveBw = params.assessment?.input.bodyweightKg ?? params.bodyweightKg ?? null;

  const badges: string[] = [];
  if (assessmentResult) {
    badges.push(
      params.hideExactBodyweight || effectiveBw === null
        ? assessmentResult.weightCategoryLabel
        : `${effectiveBw} KG · ${assessmentResult.weightCategory.toUpperCase()}`,
    );
    badges.push(assessmentResult.ageBracketLabel);
  } else {
    badges.push(`LV. ${params.accountLevel}`);
    badges.push(`${params.streakWeeks}W STREAK`);
  }

  const stats: StoryCardStatItem[] = [
    {
      label: 'POWER SCORE',
      value: assessmentResult ? String(assessmentResult.powerScore) : `Lv. ${params.accountLevel}`,
    },
    {
      label: 'STAGE',
      value: `S${clampedStageNumber}`,
    },
    {
      label: 'STREAK',
      value: `${params.streakWeeks}w`,
    },
    {
      label: 'PRs LOGGED',
      value: assessmentResult ? String(assessmentResult.liftBreakdowns.length) : '0',
    },
  ];

  const liftRows = (assessmentResult?.liftBreakdowns ?? []).map((item: LiftPrBreakdown) => ({
    label: item.lift.toUpperCase(),
    value: `${item.estimated1RmKg} kg (${item.bodyweightRatio}× BW)`,
    rankTier: item.rankTier,
  }));

  return {
    mode: 'rank',
    theme: params.theme,
    username: params.username,
    heroName: hero.name,
    heroSlug: hero.slug,
    stageNumber: clampedStageNumber,
    stageTitle: stage.title,
    assetKey: stage.assetKey,
    rankTier,
    rankBadgeLabel: heroRank.shortLabel,
    headline: heroRank.title,
    subheadline: assessmentResult
      ? `${hero.name} · Stage ${clampedStageNumber} (${stage.title})`
      : `${hero.name} · ${stage.title}`,
    badges,
    stats,
    liftRows,
    footerTag: 'RANKED ON AURARANK',
  };
}

export function buildStoryShareCaption(card: StoryCardModel): string {
  const base = `${card.username} · ${card.headline} | ${card.heroName} (${card.stageTitle})`;
  const statsSummary = card.stats.map((s) => `${s.label}: ${s.value}`).join(' · ');
  return `${base}\n${statsSummary}\n#AuraRank`;
}

/**
 * Builds a StoryWorkoutSummaryInput from a persisted workout row and its set records
 * so workout story cards reflect real exercises, sets, volume, and PRs.
 */
export function buildStoryWorkoutSummaryFromRecords(params: {
  workout: Pick<WorkoutSession, 'title' | 'active_seconds' | 'duration_seconds' | 'xp_awarded'>;
  sets: ReadonlyArray<
    Pick<WorkoutSetRecord, 'exercise_id' | 'reps' | 'weight_kg' | 'duration_seconds' | 'is_warmup' | 'is_pr'>
  >;
  accountLevel: number;
  rankTier: RankTier;
  streakWeeks: number;
}): StoryWorkoutSummaryInput {
  const { workout, sets, accountLevel, rankTier, streakWeeks } = params;
  const summary = summarizeWorkoutSets(sets);
  const exerciseCount = new Set(sets.map((set) => set.exercise_id)).size;

  return {
    title: workout.title,
    durationSeconds: workout.active_seconds ?? workout.duration_seconds,
    exerciseCount,
    completedSets: sets.length,
    workingSets: summary.workingSets,
    totalVolumeKg: Math.round(summary.volumeKg),
    xpAwarded: workout.xp_awarded,
    accountLevel,
    rankTier,
    streakWeeks,
    prsHit: summary.prSets,
  };
}
