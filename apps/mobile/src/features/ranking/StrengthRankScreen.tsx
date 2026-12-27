import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  CHARACTER_CATALOG,
  estimateOneRepMaxKg,
  evaluateLiftRankAndHeroComparison,
  evaluateStartingRank,
  getHeroRankInfo,
  getHeroRankLadder,
  getHeroRankSystem,
  GYM_SPLIT_PRESETS,
  LIFT_METADATA,
  SPLIT_FOCUS_CHOICES,
  type ExperienceLevel,
  type GymSplitPreset,
  type LiftCategory,
  type LiftPrMap,
  type SplitDayPlan,
  type StarterCharacterSlug,
  type WeekdayKey,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import { EXPERIENCE_OPTIONS } from '@/src/features/onboarding/constants';
import {
  buildDefaultAssessmentInput,
  loadSavedStrengthAssessment,
  persistStrengthAssessment,
} from '@/src/features/ranking/rankingStorage';
import { useAuth } from '@/src/hooks/useAuthSession';
import {
  fetchCharactersCatalog,
  fetchUserCharacters,
} from '@/src/services/supabase/api';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

const DAY_LABELS: Record<WeekdayKey, string> = {
  mon: 'MON',
  tue: 'TUE',
  wed: 'WED',
  thu: 'THU',
  fri: 'FRI',
  sat: 'SAT',
  sun: 'SUN',
};

const LIFT_CATEGORIES: LiftCategory[] = ['chest', 'back', 'legs', 'shoulders'];

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function StrengthRankScreen() {
  const { profile } = useAuth();
  return <StrengthRankForProfile key={profile?.id ?? 'signed-out'} />;
}

function StrengthRankForProfile() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();

  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experience_level ?? 'beginner',
  );
  const [bodyweightText, setBodyweightText] = useState(
    profile?.bodyweight_kg ? String(profile.bodyweight_kg) : '70',
  );
  const [ageText, setAgeText] = useState(profile?.age ? String(profile.age) : '22');

  const [splitPreset, setSplitPreset] = useState<GymSplitPreset>('ppl');
  const [splitSchedule, setSplitSchedule] = useState<SplitDayPlan[]>(
    GYM_SPLIT_PRESETS.ppl.schedule,
  );
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>('mon');

  const [prInputs, setPrInputs] = useState<
    Record<LiftCategory, { weight: string; reps: string }>
  >({
    chest: { weight: '', reps: '1' },
    back: { weight: '', reps: '1' },
    legs: { weight: '', reps: '1' },
    shoulders: { weight: '', reps: '1' },
  });

  const [activeCharacterSlug, setActiveCharacterSlug] = useState<StarterCharacterSlug>(
    'kairo-vanguard',
  );
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const profileIdRef = useRef<string | null>(profile?.id ?? null);
  const loadSeqRef = useRef(0);

  useEffect(() => {
    profileIdRef.current = profile?.id ?? null;
  }, [profile?.id]);

  const loadInitialState = useCallback(async () => {
    if (!profile) return;
    const targetId = profile.id;
    const reqSeq = ++loadSeqRef.current;
    const [saved, characters, owned] = await Promise.all([
      loadSavedStrengthAssessment(profile),
      fetchCharactersCatalog().catch(() => []),
      fetchUserCharacters(targetId).catch(() => []),
    ]);

    if (reqSeq !== loadSeqRef.current || targetId !== profileIdRef.current) return;

    setSaveNotice(null);
    setSaveError(null);

    const activeUserChar = owned.find((c) => c.id === profile.active_character_id);
    const activeCatalogChar = activeUserChar
      ? characters.find((c) => c.id === activeUserChar.character_id)
      : undefined;
    if (activeCatalogChar) {
      const matched = CHARACTER_CATALOG.find((c) => c.slug === activeCatalogChar.slug);
      if (matched) setActiveCharacterSlug(matched.slug);
    }

    const base = saved?.input ?? buildDefaultAssessmentInput(profile);
    setExperienceLevel(base.experienceLevel);
    setBodyweightText(String(base.bodyweightKg));
    setAgeText(String(base.age));
    setSplitPreset(base.splitPreset ?? 'ppl');
    setSplitSchedule(base.splitSchedule);
    if (base.activeCharacterSlug) {
      setActiveCharacterSlug(base.activeCharacterSlug);
    }

    const nextPrInputs: Record<LiftCategory, { weight: string; reps: string }> = {
      chest: { weight: '', reps: '1' },
      back: { weight: '', reps: '1' },
      legs: { weight: '', reps: '1' },
      shoulders: { weight: '', reps: '1' },
    };
    for (const lift of LIFT_CATEGORIES) {
      const entry = base.prs?.[lift];
      if (entry) {
        nextPrInputs[lift] = {
          weight: String(entry.weightKg),
          reps: String(entry.reps ?? 1),
        };
      }
    }
    setPrInputs(nextPrInputs);
  }, [profile]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return loadInitialState();
    });
    return () => {
      active = false;
    };
  }, [loadInitialState]);

  const parsedBw = parsePositiveNumber(bodyweightText);
  const parsedAge = parsePositiveNumber(ageText);
  const validBw = parsedBw !== null && parsedBw >= 25 && parsedBw <= 350 ? parsedBw : 70;
  const validAge =
    parsedAge !== null && parsedAge >= 13 && parsedAge <= 99 ? Math.round(parsedAge) : 22;

  const parsedPrs = useMemo<LiftPrMap>(() => {
    const out: LiftPrMap = {};
    for (const lift of LIFT_CATEGORIES) {
      const w = parsePositiveNumber(prInputs[lift].weight);
      if (w !== null && w >= 1 && w <= 500) {
        const rRaw = parsePositiveNumber(prInputs[lift].reps);
        const reps = rRaw ? Math.min(Math.max(Math.round(rRaw), 1), 30) : 1;
        out[lift] = { weightKg: w, reps };
      }
    }
    return out;
  }, [prInputs]);

  const startingEvaluation = useMemo(
    () =>
      evaluateStartingRank({
        experienceLevel,
        bodyweightKg: validBw,
        age: validAge,
      }),
    [experienceLevel, validBw, validAge],
  );

  const liveResult = useMemo(
    () =>
      evaluateLiftRankAndHeroComparison({
        experienceLevel,
        bodyweightKg: validBw,
        age: validAge,
        prs: parsedPrs,
        activeCharacterSlug,
      }),
    [experienceLevel, validBw, validAge, parsedPrs, activeCharacterSlug],
  );

  const handleSelectPreset = (preset: GymSplitPreset) => {
    setSplitPreset(preset);
    setSplitSchedule(GYM_SPLIT_PRESETS[preset].schedule.map((item) => ({ ...item })));
  };

  const handleUpdateDayFocus = (focus: string) => {
    setSplitPreset('custom');
    setSplitSchedule((prev) =>
      prev.map((item) => (item.day === selectedDay ? { ...item, focus } : item)),
    );
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaveError(null);
    setSaveNotice(null);

    if (parsedBw === null || parsedBw < 25 || parsedBw > 350) {
      setSaveError('Enter a valid bodyweight between 25 and 350 kg.');
      return;
    }
    if (parsedAge === null || parsedAge < 13 || parsedAge > 99) {
      setSaveError('Enter a valid age between 13 and 99 years.');
      return;
    }

    const targetId = profile.id;
    setSaving(true);
    try {
      const { saved, fullRpcSaved } = await persistStrengthAssessment(targetId, {
        experienceLevel,
        bodyweightKg: parsedBw,
        age: Math.round(parsedAge),
        splitPreset,
        splitSchedule,
        prs: parsedPrs,
        activeCharacterSlug,
      });
      if (targetId !== profileIdRef.current) return;
      await refreshProfile();
      if (targetId !== profileIdRef.current) return;
      setSaveNotice(
        fullRpcSaved
          ? `Saved ${saved.result.calibratedRankTitle} (${saved.result.powerScore} Power) to your hunter profile.`
          : `Saved bodyweight to cloud & calibrated ${saved.result.calibratedRankTitle} (${saved.result.powerScore} Power) on device.`,
      );
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setSaveError(err instanceof Error ? err.message : 'Unable to save strength ranking.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setSaving(false);
      }
    }
  };

  if (!profile) return null;

  const activeHeroMeta =
    CHARACTER_CATALOG.find((c) => c.slug === activeCharacterSlug) ?? CHARACTER_CATALOG[0]!;
  const activeRankSystem = getHeroRankSystem(activeCharacterSlug);
  const startingHeroRank = getHeroRankInfo(
    activeCharacterSlug,
    startingEvaluation.startingRankTier,
  );
  const calibratedHeroRank = getHeroRankInfo(
    activeCharacterSlug,
    liveResult.calibratedRankTier,
  );
  const activeHeroLadder = getHeroRankLadder(activeCharacterSlug);
  const matchedActiveStage = liveResult.activeHeroComparison?.matchedStage ?? 1;
  const activeStageMeta =
    activeHeroMeta.stages[matchedActiveStage - 1] ?? activeHeroMeta.stages[0];

  const selectedDayFocus =
    splitSchedule.find((item) => item.day === selectedDay)?.focus ?? 'Rest';

  return (
    <ScreenContainer safeTop>
      <View style={styles.topHeader}>
        <SystemButton
          label="← Back"
          variant="ghost"
          onPress={() => router.back()}
          style={styles.backBtn}
        />
        <SystemTag label="STRENGTH CALIBRATION" tone="crimson" />
      </View>

      <Text style={styles.pageTitle}>Rank, Split & Hero Match</Text>
      <Text style={styles.pageSubtitle}>
        Calibrate your bodyweight class, experience level, weekly gym split, and lift PRs to rank
        your physique against the AuraRank heroes.
      </Text>

      {/* STEP 1: EXPERIENCE + BODYWEIGHT + AGE -> STARTING GENERAL RANK */}
      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="STRENGTH CALIBRATION"
          tone="cyan"
          rightSlot={
            <RankBadge
              tier={startingEvaluation.startingRankTier}
              label={startingHeroRank.shortLabel}
            />
          }
        />
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>1 · Starting Rank & Biometrics</Text>
        </View>

        <Text style={styles.fieldLabel}>Gym Experience</Text>
        <View style={styles.chipRow}>
          {EXPERIENCE_OPTIONS.map((opt) => {
            const active = experienceLevel === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setExperienceLevel(opt.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.twoColRow}>
          <View style={styles.flexCol}>
            <SystemInput
              label="Bodyweight (kg)"
              value={bodyweightText}
              onChangeText={setBodyweightText}
              keyboardType="decimal-pad"
              placeholder="70"
            />
          </View>
          <View style={styles.flexCol}>
            <SystemInput
              label="Age (Years)"
              value={ageText}
              onChangeText={setAgeText}
              keyboardType="number-pad"
              placeholder="22"
            />
          </View>
        </View>

        <View style={styles.analysisBox}>
          <View style={styles.rowBetween}>
            <SystemTag label={startingEvaluation.weightInfo.label} tone="cyan" />
            <SystemTag label={startingEvaluation.ageInfo.label} tone="neutral" />
          </View>
          <Text style={styles.analysisHeadline}>
            {startingHeroRank.title} ({activeRankSystem.systemName})
          </Text>
          <Text style={styles.analysisCopy}>{startingEvaluation.experienceNote}</Text>
        </View>
      </SystemCard>

      {/* STEP 2: GYM SPLIT OR DAY-BY-DAY SPLIT */}
      <SystemCard>
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>2 · Gym Split (Day-by-Day)</Text>
          <SystemTag label={GYM_SPLIT_PRESETS[splitPreset].label} tone="amber" />
        </View>
        <Text style={styles.muted}>
          Pick a standard split or tap any weekday below to set your exact muscle schedule.
        </Text>

        <View style={styles.chipRow}>
          {(Object.keys(GYM_SPLIT_PRESETS) as GymSplitPreset[]).map((presetKey) => {
            const active = splitPreset === presetKey;
            return (
              <Pressable
                key={presetKey}
                onPress={() => handleSelectPreset(presetKey)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {GYM_SPLIT_PRESETS[presetKey].label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.weekGrid}>
          {splitSchedule.map((item) => {
            const active = item.day === selectedDay;
            return (
              <Pressable
                key={item.day}
                onPress={() => setSelectedDay(item.day)}
                style={[styles.dayCard, active && styles.dayCardActive]}
              >
                <Text style={styles.dayCode}>{DAY_LABELS[item.day]}</Text>
                <Text numberOfLines={1} style={styles.dayFocus}>
                  {item.focus}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fieldLabel}>
          Edit {DAY_LABELS[selectedDay]} Focus ({selectedDayFocus})
        </Text>
        <View style={styles.chipRow}>
          {SPLIT_FOCUS_CHOICES.map((choice) => {
            const active = selectedDayFocus === choice;
            return (
              <Pressable
                key={choice}
                onPress={() => handleUpdateDayFocus(choice)}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text style={[styles.miniChipText, active && styles.chipTextActive]}>
                  {choice}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SystemCard>

      {/* STEP 3: LIFT PRs (CHEST, BACK, LEGS, SHOULDERS) */}
      <SystemCard>
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>3 · Your Lift PRs (kg × Reps)</Text>
          <SystemTag
            label={`${liveResult.liftBreakdowns.length}/4 Lifts Entered`}
            tone="cyan"
          />
        </View>
        <Text style={styles.muted}>
          Enter your best Lift PRs (at least Chest & Back PR). Leave reps at 1 for true 1RM, or
          enter rep max weight × reps for automatic e1RM calculation.
        </Text>

        {LIFT_CATEGORIES.map((lift) => {
          const meta = LIFT_METADATA[lift];
          const breakdown = liveResult.liftBreakdowns.find((b) => b.lift === lift);
          const rawWeight = parsePositiveNumber(prInputs[lift].weight);
          const rawReps = parsePositiveNumber(prInputs[lift].reps) ?? 1;
          const preview1Rm = rawWeight ? estimateOneRepMaxKg(rawWeight, rawReps) : null;

          return (
            <View key={lift} style={styles.liftBlock}>
              <View style={styles.rowBetween}>
                <View style={styles.flexCol}>
                  <Text style={styles.liftTitle}>{meta.label}</Text>
                  <Text style={styles.liftCue}>{meta.exampleCue}</Text>
                </View>
                {breakdown ? (
                  <SystemTag
                    label={`${breakdown.rankTier}-Rank · ${breakdown.bodyweightRatio}× BW`}
                    tone="amber"
                  />
                ) : null}
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.weightCol}>
                  <SystemInput
                    label="Weight (kg)"
                    value={prInputs[lift].weight}
                    onChangeText={(txt) =>
                      setPrInputs((prev) => ({
                        ...prev,
                        [lift]: { ...prev[lift], weight: txt },
                      }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="e.g. 60"
                  />
                </View>
                <View style={styles.repsCol}>
                  <SystemInput
                    label="Reps"
                    value={prInputs[lift].reps}
                    onChangeText={(txt) =>
                      setPrInputs((prev) => ({
                        ...prev,
                        [lift]: { ...prev[lift], reps: txt },
                      }))
                    }
                    keyboardType="number-pad"
                    placeholder="1"
                  />
                </View>
              </View>

              {breakdown && preview1Rm ? (
                <Text style={styles.liftSubStat}>
                  e1RM: {preview1Rm} kg ({breakdown.powerScore} Power)
                  {breakdown.nextTierTargetKg
                    ? ` · Hit ${breakdown.nextTierTargetKg} kg for next tier`
                    : ' · Top Tier Reached'}
                </Text>
              ) : null}
            </View>
          );
        })}

        {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
        {saveNotice ? <Text style={styles.noticeText}>{saveNotice}</Text> : null}

        <SystemButton
          label="Save Weight, Split & Rank vs Heroes"
          onPress={handleSave}
          loading={saving}
        />
      </SystemCard>

      {/* STEP 4: CALIBRATED RANK & HERO COMPARISON */}
      <SystemCard accent="amber">
        <View style={styles.stepHeader}>
          <View style={styles.flexCol}>
            <Text style={styles.eyebrow}>{activeRankSystem.systemName.toUpperCase()}</Text>
            <Text style={styles.calibratedTitle}>{calibratedHeroRank.title}</Text>
          </View>
          <RankBadge
            tier={liveResult.calibratedRankTier}
            label={calibratedHeroRank.shortLabel}
          />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{liveResult.powerScore}</Text>
            <Text style={styles.statLbl}>Power Score</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{validBw} kg</Text>
            <Text style={styles.statLbl}>{liveResult.weightCategory.toUpperCase()}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>Age {validAge}</Text>
            <Text style={styles.statLbl}>{experienceLevel.toUpperCase()}</Text>
          </View>
        </View>

        <View style={styles.heroSpotlight}>
          <CharacterArtwork
            characterName={activeHeroMeta.name}
            stageNumber={activeStageMeta.stageNumber}
            stageTitle={activeStageMeta.title}
            assetKey={activeStageMeta.assetKey}
            compact
          />
          <View style={styles.heroSpotlightMeta}>
            <Text style={styles.eyebrow}>YOUR HERO BENCHMARK</Text>
            <Text style={styles.heroSpotlightName}>{activeHeroMeta.name}</Text>
            <Text style={styles.muted}>{activeRankSystem.inspirationTag}</Text>
            <Text style={styles.heroStageLine}>
              Matched Stage {matchedActiveStage}: {activeStageMeta.title}
            </Text>
            <Text style={styles.muted}>
              {liveResult.activeHeroComparison?.summary ?? liveResult.closestHeroMatch.summary}
            </Text>
            <SystemProgressBar
              label="Path to Stage 3 Peak"
              valueText={`${liveResult.powerScore} / ${
                liveResult.activeHeroComparison?.stage3PowerRequired ?? 780
              } Power`}
              progress={
                liveResult.powerScore /
                (liveResult.activeHeroComparison?.stage3PowerRequired ?? 780)
              }
              fillColor={colors.amber}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>{activeRankSystem.systemName} Path</Text>
        <View style={styles.chipRow}>
          {activeHeroLadder.map((step) => {
            const current = step.tier === liveResult.calibratedRankTier;
            return (
              <View
                key={step.tier}
                style={[styles.miniChip, current && styles.miniChipActive]}
              >
                <Text style={[styles.miniChipText, current && styles.chipTextActive]}>
                  {step.title}
                </Text>
              </View>
            );
          })}
        </View>

        <SystemButton
          label="Share Rank Story Card"
          onPress={() => router.push('/share?mode=rank')}
        />

        <Text style={styles.fieldLabel}>Compare Against All 10 Heroes</Text>
        <View style={styles.heroList}>
          {liveResult.heroComparisons.map((entry) => {
            const hero = CHARACTER_CATALOG.find((c) => c.slug === entry.slug);
            const stage = hero?.stages[entry.matchedStage - 1] ?? hero?.stages[0];
            const isSelected = entry.slug === activeCharacterSlug;
            const badgeTone =
              entry.relation === 'surpassed'
                ? 'emerald'
                : entry.relation === 'matched'
                  ? 'amber'
                  : 'neutral';

            return (
              <Pressable
                key={entry.slug}
                onPress={() => setActiveCharacterSlug(entry.slug)}
                style={[styles.heroRow, isSelected && styles.heroRowSelected]}
              >
                {stage && hero ? (
                  <CharacterArtwork
                    characterName={hero.name}
                    stageNumber={stage.stageNumber}
                    stageTitle={stage.title}
                    assetKey={stage.assetKey}
                    compact
                    hideStageOverlay
                  />
                ) : null}
                <View style={styles.heroRowInfo}>
                  <View style={styles.rowBetween}>
                    <Text numberOfLines={1} style={styles.heroRowName}>
                      {entry.name}
                    </Text>
                    <SystemTag label={entry.relation.toUpperCase()} tone={badgeTone} />
                  </View>
                  <Text style={styles.heroRowStage}>
                    {entry.heroRankTitle ?? `Stage ${entry.matchedStage}`} · Stage{' '}
                    {entry.matchedStage} ({entry.matchedStageTitle})
                  </Text>
                  {entry.inspirationTag ? (
                    <Text style={styles.liftCue}>{entry.inspirationTag}</Text>
                  ) : null}
                  <Text style={styles.muted}>{entry.summary}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </SystemCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    paddingHorizontal: 0,
    minHeight: 36,
  },
  pageTitle: { ...typography.h1, color: colors.textPrimary },
  pageSubtitle: { ...typography.body, color: colors.textSecondary },
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  fieldLabel: { ...typography.label, color: colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.systemBlue,
  },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.textPrimary },
  miniChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  miniChipActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.systemBlue,
  },
  miniChipText: { ...typography.caption, color: colors.textSecondary },
  twoColRow: { flexDirection: 'row', gap: spacing.sm },
  flexCol: { flex: 1 },
  weightCol: { flex: 2 },
  repsCol: { flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  analysisBox: {
    backgroundColor: colors.bgPrimary,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: spacing.xs,
  },
  analysisHeadline: { ...typography.h3, color: colors.textPrimary },
  analysisCopy: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  muted: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  weekGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dayCard: {
    width: '23%',
    minWidth: 72,
    padding: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 2,
  },
  dayCardActive: {
    borderColor: colors.amber,
    backgroundColor: colors.surfaceElevated,
  },
  dayCode: { ...typography.caption, color: colors.textMuted, fontWeight: '800' },
  dayFocus: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  liftBlock: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  liftTitle: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  liftCue: { ...typography.caption, color: colors.textMuted },
  liftSubStat: { ...typography.caption, color: colors.emerald, fontWeight: '600' },
  errorText: { ...typography.caption, color: colors.crimsonBright },
  noticeText: { ...typography.caption, color: colors.emerald, lineHeight: 18 },
  eyebrow: { ...typography.label, color: colors.amber },
  calibratedTitle: { ...typography.h2, color: colors.textPrimary },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statBox: {
    flex: 1,
    backgroundColor: colors.bgPrimary,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.sm,
    gap: 2,
  },
  statVal: { ...typography.h3, color: colors.textPrimary },
  statLbl: { ...typography.caption, color: colors.textMuted, fontSize: 10 },
  heroSpotlight: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.bgPrimary,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.sm,
  },
  heroSpotlightMeta: { flex: 1, gap: spacing.xs },
  heroSpotlightName: { ...typography.h3, color: colors.textPrimary },
  heroStageLine: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  heroList: { gap: spacing.sm },
  heroRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  heroRowSelected: {
    borderColor: colors.cyan,
    backgroundColor: colors.surfaceElevated,
  },
  heroRowInfo: { flex: 1, gap: 4 },
  heroRowName: { ...typography.body, color: colors.textPrimary, fontWeight: '700', flex: 1 },
  heroRowStage: { ...typography.caption, color: colors.amber, fontWeight: '700' },
});
