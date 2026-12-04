import { describe, expect, it } from 'vitest';
import {
  checkEvolutionReadiness,
  estimateWorkoutXpPreview,
  getLevelProgressRatio,
  rankTierForLevel,
  xpRequiredForLevel,
} from '../src/index';

describe('XP previews, rank boundaries, and character evolution checks', () => {
  it('computes exact XP requirements across levels', () => {
    expect(xpRequiredForLevel(0)).toBe(150);
    expect(xpRequiredForLevel(1)).toBe(150);
    expect(xpRequiredForLevel(2)).toBe(395);
    expect(xpRequiredForLevel(10)).toBe(3767);
  });

  it('maps rank tier boundaries E through S accurately', () => {
    expect(rankTierForLevel(1)).toBe('E');
    expect(rankTierForLevel(4)).toBe('E');
    expect(rankTierForLevel(5)).toBe('D');
    expect(rankTierForLevel(11)).toBe('D');
    expect(rankTierForLevel(12)).toBe('C');
    expect(rankTierForLevel(21)).toBe('C');
    expect(rankTierForLevel(22)).toBe('B');
    expect(rankTierForLevel(34)).toBe('B');
    expect(rankTierForLevel(35)).toBe('A');
    expect(rankTierForLevel(49)).toBe('A');
    expect(rankTierForLevel(50)).toBe('S');
    expect(rankTierForLevel(99)).toBe('S');
  });

  it('clamps progress ratio cleanly between 0 and 1', () => {
    expect(getLevelProgressRatio(-10, 1)).toBe(0);
    expect(getLevelProgressRatio(75, 1)).toBe(0.5);
    expect(getLevelProgressRatio(999, 1)).toBe(1);
  });

  it('evaluates workout XP previews with effort threshold, tiers, streak & 600 cap', () => {
    expect(estimateWorkoutXpPreview({ durationSeconds: 300, workingSets: 8 })).toBe(0);
    expect(estimateWorkoutXpPreview({ durationSeconds: 900, workingSets: 2 })).toBe(0);
    // Timed cardio >= 15 min (900s) qualifies even with <4 sets
    expect(
      estimateWorkoutXpPreview({ durationSeconds: 1000, workingSets: 1, cardioSeconds: 900 }),
    ).toBe(110);
    // 15 working sets = 100 base + 12*10 + 3*5 = 235
    expect(estimateWorkoutXpPreview({ durationSeconds: 2400, workingSets: 15 })).toBe(235);
    // 25 working sets caps set bonus at 20 sets (100 + 120 + 40 = 260) * 1.30 = 338
    expect(
      estimateWorkoutXpPreview({ durationSeconds: 3600, workingSets: 25, streakWeeks: 10 }),
    ).toBe(338);
  });

  it('evaluates character evolution readiness across level, workouts, shards, and stage order', () => {
    const stage2 = {
      stage_number: 2,
      min_char_level: 10,
      min_workouts_with: 10,
      required_shards: 150,
    };

    const notReady = checkEvolutionReadiness(
      { char_level: 8, workouts_completed: 7, current_stage: 1 },
      stage2,
      100,
    );
    expect(notReady.canEvolve).toBe(false);
    expect(notReady.missingLevel).toBe(2);
    expect(notReady.missingWorkouts).toBe(3);
    expect(notReady.missingShards).toBe(50);

    const ready = checkEvolutionReadiness(
      { char_level: 10, workouts_completed: 12, current_stage: 1 },
      stage2,
      150,
    );
    expect(ready.canEvolve).toBe(true);
    expect(ready.missingLevel).toBe(0);

    // Cannot skip stages (stage 1 -> stage 3)
    const skipped = checkEvolutionReadiness(
      { char_level: 30, workouts_completed: 40, current_stage: 1 },
      { stage_number: 3, min_char_level: 25, min_workouts_with: 30, required_shards: 450 },
      500,
    );
    expect(skipped.canEvolve).toBe(false);
  });
});
