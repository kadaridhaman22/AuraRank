import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  classifyAge,
  classifyBodyweight,
  estimateOneRepMaxKg,
  evaluateLiftRankAndHeroComparison,
  evaluateStartingRank,
  getHeroRankInfo,
  getHeroRankLadder,
  getTodaySplitFocus,
  GYM_SPLIT_PRESETS,
  loadStrengthAssessmentLocal,
  saveStrengthAssessmentLocal,
  StrengthAssessmentInputSchema,
  type KeyValueStorage,
} from '../src';

describe('strengthRanking', () => {
  it('assigns beginner starting rank and classifies bodyweight & age brackets', () => {
    expect(classifyBodyweight(56).category).toBe('feather');
    expect(classifyBodyweight(67).category).toBe('light');
    expect(classifyBodyweight(75).category).toBe('middle');
    expect(classifyBodyweight(86).category).toBe('cruiser');
    expect(classifyBodyweight(98).category).toBe('heavy');

    expect(classifyAge(16).bracket).toBe('teen');
    expect(classifyAge(26).bracket).toBe('prime');
    expect(classifyAge(44).bracket).toBe('masters_40');
    expect(classifyAge(55).bracket).toBe('masters_50');

    const start = evaluateStartingRank({
      experienceLevel: 'beginner',
      bodyweightKg: 68,
      age: 22,
    });
    expect(start.startingRankTier).toBe('E');
    expect(start.weightInfo.category).toBe('light');
    expect(start.ageInfo.bracket).toBe('prime');
  });

  it('calibrates exact rank tiers, power scores, and hero stages from chest & back PRs', () => {
    const uncalibrated = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'beginner',
      bodyweightKg: 68,
      age: 22,
      prs: {},
      activeCharacterSlug: 'kairo-vanguard',
    });
    expect(uncalibrated.hasLiftPrs).toBe(false);
    expect(uncalibrated.calibratedRankTier).toBe('E');
    expect(uncalibrated.powerScore).toBe(140);
    expect(uncalibrated.activeHeroComparison?.matchedStage).toBe(1);
    expect(uncalibrated.activeHeroComparison?.relation).toBe('chasing');

    const beginnerLight = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'beginner',
      bodyweightKg: 70,
      age: 23,
      prs: {
        chest: { weightKg: 40, reps: 1 },
        back: { weightKg: 55, reps: 1 },
      },
      activeCharacterSlug: 'kairo-vanguard',
    });

    expect(beginnerLight.hasLiftPrs).toBe(true);
    expect(beginnerLight.startingRankTier).toBe('E');
    expect(beginnerLight.calibratedRankTier).toBe('D');
    expect(beginnerLight.powerScore).toBeGreaterThanOrEqual(290);
    expect(beginnerLight.powerScore).toBeLessThanOrEqual(330);
    expect(beginnerLight.liftBreakdowns).toHaveLength(2);
    expect(beginnerLight.activeHeroComparison?.slug).toBe('kairo-vanguard');
    expect(beginnerLight.activeHeroComparison?.matchedStage).toBe(1);
    expect(beginnerLight.activeHeroComparison?.relation).toBe('matched');

    const strongLifter = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'advanced',
      bodyweightKg: 75,
      age: 27,
      prs: {
        chest: { weightKg: 130, reps: 1 },
        back: { weightKg: 185, reps: 1 },
        legs: { weightKg: 165, reps: 1 },
        shoulders: { weightKg: 82, reps: 1 },
      },
      activeCharacterSlug: 'torin-sentinel',
    });

    expect(strongLifter.calibratedRankTier).toBe('S');
    expect(strongLifter.powerScore).toBe(920);
    expect(strongLifter.activeHeroComparison?.matchedStage).toBe(3);
    expect(strongLifter.activeHeroComparison?.relation).toBe('surpassed');
    expect(strongLifter.heroComparisons).toHaveLength(10);
  });

  it('accounts for age, experience level, bodyweight class, and multi-rep e1RM', () => {
    expect(estimateOneRepMaxKg(80, 1)).toBe(80);
    expect(estimateOneRepMaxKg(80, 5)).toBeCloseTo(93.3, 1);

    const primeAdvanced = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'advanced',
      bodyweightKg: 75,
      age: 25,
      prs: { chest: { weightKg: 80, reps: 1 }, back: { weightKg: 110, reps: 1 } },
    });

    const primeBeginner = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'beginner',
      bodyweightKg: 75,
      age: 25,
      prs: { chest: { weightKg: 80, reps: 1 }, back: { weightKg: 110, reps: 1 } },
    });

    const masters = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'intermediate',
      bodyweightKg: 75,
      age: 52,
      prs: { chest: { weightKg: 80, reps: 1 }, back: { weightKg: 110, reps: 1 } },
    });

    const lightClass = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'intermediate',
      bodyweightKg: 58,
      age: 25,
      prs: { chest: { weightKg: 58, reps: 1 }, back: { weightKg: 87, reps: 1 } },
    });

    const heavyClass = evaluateLiftRankAndHeroComparison({
      experienceLevel: 'intermediate',
      bodyweightKg: 96,
      age: 25,
      prs: { chest: { weightKg: 96, reps: 1 }, back: { weightKg: 144, reps: 1 } },
    });

    expect(primeBeginner.powerScore).toBeGreaterThan(primeAdvanced.powerScore);
    expect(masters.powerScore).toBeGreaterThan(primeBeginner.powerScore);
    // Identical raw 1.0x/1.5x BW ratios earn higher allometric score at heavier weight class
    expect(heavyClass.powerScore).toBeGreaterThan(lightClass.powerScore);
  });

  it('validates split schedules, rejects out-of-range inputs, and picks today focus', () => {
    const parsed = StrengthAssessmentInputSchema.parse({
      experienceLevel: 'beginner',
      bodyweightKg: 68,
      age: 21,
      splitPreset: 'bro_split',
      splitSchedule: GYM_SPLIT_PRESETS.bro_split.schedule,
      prs: { chest: { weightKg: 55, reps: 5 }, back: { weightKg: 75, reps: 5 } },
    });

    expect(parsed.splitSchedule).toHaveLength(7);
    const monday = new Date('2026-12-07T10:00:00Z');
    expect(getTodaySplitFocus(parsed.splitSchedule, monday)).toEqual({
      day: 'mon',
      focus: 'Chest',
    });

    const badWeight = StrengthAssessmentInputSchema.safeParse({
      ...parsed,
      bodyweightKg: 15,
    });
    expect(badWeight.success).toBe(false);

    const badAge = StrengthAssessmentInputSchema.safeParse({
      ...parsed,
      age: 10,
    });
    expect(badAge.success).toBe(false);
  });

  it('isolates saved strength assessments per user account and rejects corrupt storage', async () => {
    const store = new Map<string, string>();
    const storage: KeyValueStorage = {
      async getItem(key) {
        return store.get(key) ?? null;
      },
      async setItem(key, value) {
        store.set(key, value);
      },
      async removeItem(key) {
        store.delete(key);
      },
    };

    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';
    const input = StrengthAssessmentInputSchema.parse({
      experienceLevel: 'beginner',
      bodyweightKg: 68,
      age: 22,
      splitPreset: 'ppl',
      splitSchedule: GYM_SPLIT_PRESETS.ppl.schedule,
      prs: { chest: { weightKg: 50, reps: 1 }, back: { weightKg: 70, reps: 1 } },
    });
    const result = evaluateLiftRankAndHeroComparison(input);

    await saveStrengthAssessmentLocal(storage, userA, {
      input,
      result,
      updatedAt: '2026-12-06T12:00:00.000Z',
    });

    expect((await loadStrengthAssessmentLocal(storage, userA))?.result.powerScore).toBe(
      result.powerScore,
    );
    expect(await loadStrengthAssessmentLocal(storage, userB)).toBeNull();

    await storage.setItem(`aurarank:strength_assessment:${userB}`, '{corrupt');
    expect(await loadStrengthAssessmentLocal(storage, userB)).toBeNull();
  });

  it('maps rank tiers into hero-specific progression ladders across all 10 characters', () => {
    expect(getHeroRankInfo('kairo-vanguard', 'S').title).toBe('Silver Instinct');
    expect(getHeroRankInfo('ren-striker', 'S').title).toBe('S-Rank Shadow Monarch');
    expect(getHeroRankInfo('soren-voidrunner', 'C').title).toBe('Chunin Tactician');
    expect(getHeroRankInfo('torin-sentinel', 'S').title).toBe('Zero-Limit Apex');
    expect(getHeroRankInfo('dax-emberguard', 'D').title).toBe('Gear 2 Steam');

    for (const hero of CHARACTER_CATALOG) {
      const ladder = getHeroRankLadder(hero.slug);
      expect(ladder.map((entry) => entry.tier)).toEqual(['E', 'D', 'C', 'B', 'A', 'S']);
    }
  });
});
