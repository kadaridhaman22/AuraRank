import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  getCharacterQuestProfile,
  getEvolutionVideoSpec,
  splitQuestsByCharacter,
  type ActiveQuestItem,
} from '../src';

describe('characterQuests & evolutionVideos', () => {
  it('provides a quest profile with daily and weekly tasks for every starter character', () => {
    for (const hero of CHARACTER_CATALOG) {
      const profile = getCharacterQuestProfile(hero.slug);
      expect(profile.slug).toBe(hero.slug);
      expect(profile.tasks.some((t) => t.cadence === 'daily')).toBe(true);
      expect(profile.tasks.some((t) => t.cadence === 'weekly')).toBe(true);
    }
  });

  it('splits server quests by character_slug and focus_category while keeping shared quests separate', () => {
    const quests: ActiveQuestItem[] = [
      {
        user_quest_id: '00000000-0000-0000-0000-000000000001',
        quest_id: '00000000-0000-0000-0000-000000000101',
        slug: 'daily-complete-1-workout',
        cadence: 'daily',
        title: 'Daily Awakening',
        description: 'Complete 1 workout.',
        rule_type: 'complete_workouts',
        target_value: 1,
        progress_value: 0,
        reward_account_xp: 75,
        reward_shards: 25,
        character_slug: null,
        focus_category: null,
        period_key: '2026-12-16',
        completed_at: null,
        claimed_at: null,
      },
      {
        user_quest_id: '00000000-0000-0000-0000-000000000002',
        quest_id: '00000000-0000-0000-0000-000000000102',
        slug: 'focus-strength-sets',
        cadence: 'daily',
        title: 'Vanguard Iron Trial',
        description: 'Log 6 strength sets.',
        rule_type: 'strength_sets',
        target_value: 6,
        progress_value: 3,
        reward_account_xp: 80,
        reward_shards: 30,
        character_slug: null,
        focus_category: 'strength',
        period_key: '2026-12-16',
        completed_at: null,
        claimed_at: null,
      },
      {
        user_quest_id: '00000000-0000-0000-0000-000000000003',
        quest_id: '00000000-0000-0000-0000-000000000103',
        slug: 'aria-sage:cardio-surge',
        cadence: 'daily',
        title: 'Tempest Surge',
        description: 'Log 15 cardio minutes.',
        rule_type: 'cardio_minutes',
        target_value: 15,
        progress_value: 0,
        reward_account_xp: 80,
        reward_shards: 30,
        character_slug: 'aria-sage',
        focus_category: 'cardio',
        period_key: '2026-12-16',
        completed_at: null,
        claimed_at: null,
      },
    ];

    const kairoSplit = splitQuestsByCharacter({
      characterSlug: 'kairo-vanguard',
      activeQuests: quests,
      userCharacter: { char_level: 6, workouts_completed: 4, current_stage: 1 },
      nextStage: { min_char_level: 10, min_workouts_with: 10, required_shards: 150 },
      availableShards: 160,
    });

    expect(kairoSplit.characterQuests.map((q) => q.slug)).toEqual(['focus-strength-sets']);
    expect(kairoSplit.sharedQuests.map((q) => q.slug)).toEqual(['daily-complete-1-workout']);
    expect(kairoSplit.evolutionTasks).toHaveLength(3);
    expect(kairoSplit.evolutionTasks.find((t) => t.id === 'evo-shards')?.completed).toBe(true);

    const ariaSplit = splitQuestsByCharacter({
      characterSlug: 'aria-sage',
      activeQuests: quests,
    });
    expect(ariaSplit.characterQuests.map((q) => q.slug)).toEqual(['aria-sage:cardio-surge']);
  });

  it('returns goku-saiyan evolution video spec', () => {
    const stage2 = getEvolutionVideoSpec('kairo-vanguard', 2);
    const stage3 = getEvolutionVideoSpec('aria-sage', 3);
    expect(stage2.style).toBe('goku-saiyan');
    expect(stage2.auraPrimary).toBe('#FFD60A');
    expect(stage3.powerMultiplierLabel).toContain('×100');
  });
});
