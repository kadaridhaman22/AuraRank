import { describe, expect, it } from 'vitest';
import {
  buildStoryCardModel,
  buildStoryShareCaption,
  buildStoryWorkoutSummaryFromRecords,
  evaluateLiftRankAndHeroComparison,
  GYM_SPLIT_PRESETS,
  StrengthAssessmentInputSchema,
  type SavedStrengthAssessment,
} from '../src';

describe('storyCard builder', () => {
  it('builds rank story card with hero match and respects hideExactBodyweight privacy toggle', () => {
    const input = StrengthAssessmentInputSchema.parse({
      experienceLevel: 'beginner',
      bodyweightKg: 72,
      age: 24,
      splitPreset: 'ppl',
      splitSchedule: GYM_SPLIT_PRESETS.ppl.schedule,
      prs: {
        chest: { weightKg: 80, reps: 1 },
        back: { weightKg: 115, reps: 1 },
      },
      activeCharacterSlug: 'torin-sentinel',
    });
    const assessment: SavedStrengthAssessment = {
      input,
      result: evaluateLiftRankAndHeroComparison(input),
      updatedAt: '2026-12-06T12:00:00.000Z',
    };

    const publicCard = buildStoryCardModel({
      mode: 'rank',
      theme: 'cobalt',
      username: 'dhaman22',
      accountLevel: 3,
      accountRankTier: 'E',
      streakWeeks: 2,
      assessment,
      hideExactBodyweight: false,
    });

    expect(publicCard.heroSlug).toBe('torin-sentinel');
    expect(publicCard.rankTier).toBe(assessment.result.calibratedRankTier);
    expect(publicCard.badges[0]).toContain('72 KG');
    expect(publicCard.liftRows).toHaveLength(2);
    expect(publicCard.liftRows[0]?.label).toBe('CHEST');

    const privateCard = buildStoryCardModel({
      mode: 'rank',
      theme: 'crimson',
      username: 'dhaman22',
      accountLevel: 3,
      accountRankTier: 'E',
      streakWeeks: 2,
      assessment,
      hideExactBodyweight: true,
    });

    expect(privateCard.badges[0]).toBe(assessment.result.weightCategoryLabel);
    expect(privateCard.badges[0]).not.toContain('72 KG');
  });

  it('builds workout story card with XP, active duration, volume, and share caption', () => {
    const card = buildStoryCardModel({
      mode: 'workout',
      theme: 'gold',
      username: 'dhaman22',
      accountLevel: 5,
      accountRankTier: 'D',
      streakWeeks: 4,
      heroSlug: 'kairo-vanguard',
      heroStageNumber: 2,
      workout: {
        title: 'Push Power Day',
        durationSeconds: 2540,
        exerciseCount: 4,
        completedSets: 14,
        workingSets: 12,
        totalVolumeKg: 4200,
        xpAwarded: 264,
        accountLevel: 5,
        rankTier: 'D',
        streakWeeks: 4,
        prsHit: 2,
      },
    });

    expect(card.stageNumber).toBe(2);
    expect(card.stageTitle).toBe('Steel Warden');
    expect(card.assetKey).toBe('kairo_stage_2');
    expect(card.stats.find((s) => s.label === 'XP EARNED')?.value).toBe('+264');
    expect(card.stats.find((s) => s.label === 'ACTIVE TIME')?.value).toBe('42m 20s');
    expect(card.badges).toContain('2 PRS');

    const caption = buildStoryShareCaption(card);
    expect(caption).toContain('Push Power Day');
    expect(caption).toContain('#AuraRank');
  });

  it('derives workout story summary stats accurately from persisted workout set records', () => {
    const summary = buildStoryWorkoutSummaryFromRecords({
      workout: {
        title: 'Upper Strength',
        active_seconds: 1950,
        duration_seconds: 2100,
        xp_awarded: 245,
      },
      sets: [
        {
          exercise_id: '11111111-1111-4111-8111-111111111111',
          reps: 10,
          weight_kg: 40,
          duration_seconds: null,
          is_warmup: true,
          is_pr: false,
        },
        {
          exercise_id: '11111111-1111-4111-8111-111111111111',
          reps: 5,
          weight_kg: 80,
          duration_seconds: null,
          is_warmup: false,
          is_pr: true,
        },
        {
          exercise_id: '22222222-2222-4222-8222-222222222222',
          reps: 8,
          weight_kg: 60,
          duration_seconds: null,
          is_warmup: false,
          is_pr: false,
        },
      ],
      accountLevel: 4,
      rankTier: 'D',
      streakWeeks: 3,
    });

    expect(summary).toEqual({
      title: 'Upper Strength',
      durationSeconds: 1950,
      exerciseCount: 2,
      completedSets: 3,
      workingSets: 2,
      totalVolumeKg: 880,
      xpAwarded: 245,
      accountLevel: 4,
      rankTier: 'D',
      streakWeeks: 3,
      prsHit: 1,
    });
  });
});
