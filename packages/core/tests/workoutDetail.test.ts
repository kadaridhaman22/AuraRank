import { describe, expect, it } from 'vitest';
import {
  parseWorkoutXpBreakdown,
  summarizeWorkoutSets,
  type WorkoutSetRecord,
} from '../src/index';

function set(
  overrides: Partial<Pick<WorkoutSetRecord, 'reps' | 'weight_kg' | 'duration_seconds' | 'is_warmup' | 'is_pr'>>,
): Pick<WorkoutSetRecord, 'reps' | 'weight_kg' | 'duration_seconds' | 'is_warmup' | 'is_pr'> {
  return {
    reps: null,
    weight_kg: null,
    duration_seconds: null,
    is_warmup: false,
    is_pr: false,
    ...overrides,
  };
}

describe('summarizeWorkoutSets', () => {
  it('totals working sets, warmups, PRs, volume and timed seconds', () => {
    const summary = summarizeWorkoutSets([
      set({ reps: 10, weight_kg: 50, is_pr: true }),
      set({ reps: 8, weight_kg: 52.5 }),
      set({ reps: 10, weight_kg: 20, is_warmup: true }),
      set({ duration_seconds: 45, weight_kg: 0 }),
    ]);

    expect(summary).toEqual({
      workingSets: 3,
      warmupSets: 1,
      prSets: 1,
      volumeKg: 920,
      timedSeconds: 45,
    });
  });

  it('excludes warmup sets from volume and timed totals', () => {
    const summary = summarizeWorkoutSets([
      set({ reps: 5, weight_kg: 100, is_warmup: true, duration_seconds: 30 }),
    ]);

    expect(summary.volumeKg).toBe(0);
    expect(summary.timedSeconds).toBe(0);
    expect(summary.warmupSets).toBe(1);
  });

  it('rounds volume to two decimal places', () => {
    expect(summarizeWorkoutSets([set({ reps: 3, weight_kg: 33.333 })]).volumeKg).toBe(100);
  });

  it('returns zeros for an empty workout', () => {
    expect(summarizeWorkoutSets([])).toEqual({
      workingSets: 0,
      warmupSets: 0,
      prSets: 0,
      volumeKg: 0,
      timedSeconds: 0,
    });
  });
});

describe('parseWorkoutXpBreakdown', () => {
  it('reads a complete complete_workout metadata object', () => {
    const breakdown = parseWorkoutXpBreakdown({
      base_xp: 40,
      set_xp: 30,
      pr_xp: 20,
      streak_mult: 1.1,
      focus_bonus_applied: 'strength',
      active_seconds: 1800,
      paused_seconds: 120,
      working_sets: 9,
      prs_hit: 1,
    });

    expect(breakdown).toMatchObject({
      base_xp: 40,
      set_xp: 30,
      pr_xp: 20,
      streak_mult: 1.1,
      active_seconds: 1800,
      paused_seconds: 120,
      working_sets: 9,
      prs_hit: 1,
    });
  });

  it('defaults missing keys to zero and multiplier to 1', () => {
    expect(parseWorkoutXpBreakdown({ base_xp: 12 })).toEqual({
      base_xp: 12,
      set_xp: 0,
      pr_xp: 0,
      streak_mult: 1,
      active_seconds: 0,
      paused_seconds: 0,
      working_sets: 0,
      prs_hit: 0,
    });
  });

  it('returns all zeros for missing or malformed metadata', () => {
    const zeros = parseWorkoutXpBreakdown({});
    expect(parseWorkoutXpBreakdown(null)).toEqual(zeros);
    expect(parseWorkoutXpBreakdown('not-an-object')).toEqual(zeros);
    expect(parseWorkoutXpBreakdown({ base_xp: 'lots' })).toEqual(zeros);
  });
});
