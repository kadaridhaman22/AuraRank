import { describe, expect, it } from 'vitest';
import {
  CompleteWorkoutRequestSchema,
  CompleteWorkoutResponseSchema,
  InitializeProfileRequestSchema,
  getLevelProgressRatio,
  rankTierForLevel,
  xpRequiredForLevel,
} from '../src/index';

describe('AuraRank core schemas & progression previews', () => {
  it('validates initialize_profile payload and defaults', () => {
    const parsed = InitializeProfileRequestSchema.parse({
      p_username: 'Shadow_Hunter01',
    });

    expect(parsed.p_starter_character_slug).toBe('kairo-vanguard');
    expect(parsed.p_timezone).toBe('Asia/Kolkata');
    expect(parsed.p_weekly_target).toBe(3);
    expect(parsed.p_experience_level).toBe('beginner');
    expect(parsed.p_primary_goal).toBe('general_fitness');
    expect(parsed.p_training_environment).toBe('gym');
  });

  it('rejects workout sets with neither reps nor duration_seconds', () => {
    const res = CompleteWorkoutRequestSchema.safeParse({
      p_idempotency_key: '11111111-1111-4111-8111-111111111111',
      p_title: 'Test Session',
      p_started_at: '2026-12-04T10:00:00Z',
      p_ended_at: '2026-12-04T10:45:00Z',
      p_sets: [
        {
          exercise_id: '22222222-2222-4222-8222-222222222222',
          weight_kg: 40,
        },
      ],
    });

    expect(res.success).toBe(false);
  });

  it('validates complete_workout request & response contracts', () => {
    const req = CompleteWorkoutRequestSchema.parse({
      p_idempotency_key: '11111111-1111-4111-8111-111111111111',
      p_title: 'Home Circuit',
      p_started_at: '2026-12-04T10:00:00+05:30',
      p_ended_at: '2026-12-04T10:35:00+05:30',
      p_sets: [
        {
          exercise_id: '22222222-2222-4222-8222-222222222222',
          reps: 15,
          weight_kg: 0,
        },
        {
          exercise_id: '33333333-3333-4333-8333-333333333333',
          duration_seconds: 45,
        },
      ],
    });

    expect(req.p_sets).toHaveLength(2);

    const resp = CompleteWorkoutResponseSchema.parse({
      status: 'completed',
      workout_id: '44444444-4444-4444-8444-444444444444',
      xp_awarded: 140,
      char_xp_gained: 154,
      validation_status: 'valid',
      account_xp: 140,
      account_level: 1,
      rank_tier: 'E',
      char_level: 1,
      prs_hit: 0,
      streak_weeks: 1,
      achievements_unlocked: [],
    });

    expect(resp.xp_awarded).toBe(140);
  });

  it('matches SQL level and rank formulas', () => {
    expect(xpRequiredForLevel(1)).toBe(150);
    expect(rankTierForLevel(1)).toBe('E');
    expect(rankTierForLevel(5)).toBe('D');
    expect(rankTierForLevel(12)).toBe('C');
    expect(rankTierForLevel(22)).toBe('B');
    expect(rankTierForLevel(35)).toBe('A');
    expect(rankTierForLevel(50)).toBe('S');
    expect(getLevelProgressRatio(75, 1)).toBe(0.5);
  });
});
