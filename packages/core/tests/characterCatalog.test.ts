import { describe, expect, it } from 'vitest';
import { CHARACTER_CATALOG, StarterCharacterSlugSchema } from '../src';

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
});
