import { describe, expect, it } from 'vitest';
import {
  buildSplitExerciseSeeds,
  CHARACTER_CATALOG,
  DEFAULT_EVOLUTION_REQUIREMENTS,
  getEvolutionVideoSpec,
  getHeroRankInfo,
  getHeroRankLadder,
  StarterCharacterSlugSchema,
} from '../src';

describe('character catalogue', () => {
  it('contains ten selectable original character concepts split evenly by gender', () => {
    expect(CHARACTER_CATALOG).toHaveLength(10);
    expect(CHARACTER_CATALOG.filter((character) => character.gender === 'male')).toHaveLength(5);
    expect(CHARACTER_CATALOG.filter((character) => character.gender === 'female')).toHaveLength(5);
    expect(new Set(CHARACTER_CATALOG.map((character) => character.slug)).size).toBe(10);
    for (const character of CHARACTER_CATALOG) {
      expect(StarterCharacterSlugSchema.parse(character.slug)).toBe(character.slug);
    }
  });

  it('defines three uniquely keyed stages for every character', () => {
    const keys: string[] = CHARACTER_CATALOG.flatMap((character): string[] =>
      character.stages.map((stage) => stage.assetKey),
    );

    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
    for (const character of CHARACTER_CATALOG) {
      expect(character.stages.map((stage) => stage.stageNumber)).toEqual([1, 2, 3]);
    }
  });

  it('assigns a balanced +10% archetype focus bonus to every starter character', () => {
    const expectedCategoryByArchetype = {
      vanguard: 'strength',
      striker: 'bodyweight',
      sage: 'cardio',
    } as const;

    for (const character of CHARACTER_CATALOG) {
      expect(character.focusBonus.charXpBonusPct).toBe(10);
      expect(character.focusBonus.category).toBe(
        expectedCategoryByArchetype[character.archetype],
      );
    }
  });

  it('keeps Stage 1 unlocked, Stage 2 motivating, and Stage 3 very tough', () => {
    expect(DEFAULT_EVOLUTION_REQUIREMENTS[1].minLevel).toBe(1);
    expect(DEFAULT_EVOLUTION_REQUIREMENTS[1].requiredShards).toBe(0);
    expect(DEFAULT_EVOLUTION_REQUIREMENTS[2].minLevel).toBeLessThan(
      DEFAULT_EVOLUTION_REQUIREMENTS[3].minLevel,
    );
    expect(DEFAULT_EVOLUTION_REQUIREMENTS[3].minWorkouts).toBeGreaterThanOrEqual(50);
    expect(DEFAULT_EVOLUTION_REQUIREMENTS[3].requiredShards).toBeGreaterThanOrEqual(750);
  });

  it('builds split workout seeds matching the day focus', () => {
    const sampleExercises = [
      {
        id: '00000000-0000-0000-0000-000000000001',
        slug: 'barbell-bench-press',
        name: 'Barbell Bench Press',
        category: 'strength' as const,
        primary_muscle: 'chest',
        equipment: 'barbell',
        created_by: null,
        is_verified: true,
      },
      {
        id: '00000000-0000-0000-0000-000000000002',
        slug: 'lat-pulldown',
        name: 'Lat Pulldown',
        category: 'strength' as const,
        primary_muscle: 'back',
        equipment: 'cable',
        created_by: null,
        is_verified: true,
      },
      {
        id: '00000000-0000-0000-0000-000000000003',
        slug: 'plank',
        name: 'Plank',
        category: 'bodyweight' as const,
        primary_muscle: 'core',
        equipment: 'bodyweight',
        created_by: null,
        is_verified: true,
      },
    ];

    const pushSeeds = buildSplitExerciseSeeds('Push', sampleExercises);
    expect(pushSeeds).toHaveLength(1);
    expect(pushSeeds[0]?.exercise.slug).toBe('barbell-bench-press');
    expect(pushSeeds[0]?.targetRepsMin).toBe(10);

    const cardioCoreSeeds = buildSplitExerciseSeeds('Cardio & Core', sampleExercises);
    expect(cardioCoreSeeds).toHaveLength(1);
    expect(cardioCoreSeeds[0]?.exercise.slug).toBe('plank');
    expect(cardioCoreSeeds[0]?.targetDurationSeconds).toBe(45);

    const fallbackSeeds = buildSplitExerciseSeeds('Unknown Split', sampleExercises, 2);
    expect(fallbackSeeds).toHaveLength(2);
    expect(buildSplitExerciseSeeds('Push', [])).toEqual([]);
  });

  it('provides 6-tier hero rank ladders for every starter companion', () => {
    for (const character of CHARACTER_CATALOG) {
      const ladder = getHeroRankLadder(character.slug);
      expect(ladder.map((entry) => entry.tier)).toEqual(['E', 'D', 'C', 'B', 'A', 'S']);
      expect(getHeroRankInfo(character.slug, 'S')).toEqual(ladder[5]);
    }
  });

  it('resolves evolution video specs for Stage 2 and apex Stage 3 ascensions', () => {
    const stage2Spec = getEvolutionVideoSpec('kairo-vanguard', 2);
    const stage3Spec = getEvolutionVideoSpec('elara-moonblade', 3);

    expect(stage2Spec.durationMs).toBeGreaterThan(stage2Spec.burstEndMs);
    expect(stage2Spec.burstEndMs).toBeGreaterThan(stage2Spec.chargeEndMs);
    expect(stage3Spec.headline).not.toBe(stage2Spec.headline);
    expect(stage3Spec.powerMultiplierLabel).toContain('100');
  });
});
