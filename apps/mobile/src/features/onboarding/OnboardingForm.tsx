import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  evaluateStartingRank,
  getHeroRankSystem,
  GYM_SPLIT_PRESETS,
  InitializeProfileRequestSchema,
  type ExperienceLevel,
  type PrimaryGoal,
  type StarterCharacterSlug,
  type TrainingEnvironment,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import {
  ENVIRONMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  STARTER_CHARACTERS,
} from '@/src/features/onboarding/constants';
import { persistStrengthAssessment } from '@/src/features/ranking/rankingStorage';
import { initializeProfile } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, getDeviceTimezone } from '@/src/utilities/format';

function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(opt.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function OnboardingForm() {
  const { session, refreshProfile, signOut } = useAuth();
  const [username, setUsername] = useState('');
  const [experience, setExperience] = useState<ExperienceLevel>('beginner');
  const [goal, setGoal] = useState<PrimaryGoal>('general_fitness');
  const [environment, setEnvironment] = useState<TrainingEnvironment>('gym');
  const [weeklyTarget, setWeeklyTarget] = useState<number>(3);
  const [starterSlug, setStarterSlug] = useState<StarterCharacterSlug>('kairo-vanguard');
  const [bodyweight, setBodyweight] = useState('');
  const [ageText, setAgeText] = useState('22');
  const [height, setHeight] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startingPreview = useMemo(() => {
    const rawBw = bodyweight.trim() ? Number(bodyweight.trim()) : 70;
    const rawAge = ageText.trim() ? Number(ageText.trim()) : 22;
    const safeBw = Number.isFinite(rawBw) && rawBw >= 25 && rawBw <= 350 ? rawBw : 70;
    const safeAge = Number.isFinite(rawAge) && rawAge >= 13 && rawAge <= 99 ? Math.round(rawAge) : 22;
    return evaluateStartingRank({
      experienceLevel: experience,
      bodyweightKg: safeBw,
      age: safeAge,
    });
  }, [ageText, bodyweight, experience]);

  const handleSubmit = async () => {
    setError(null);
    const parsedBw = bodyweight.trim() ? Number(bodyweight.trim()) : null;
    const parsedHt = height.trim() ? Number(height.trim()) : null;
    const parsedAge = ageText.trim() ? Number(ageText.trim()) : 22;

    if (parsedBw !== null && Number.isNaN(parsedBw)) {
      setError('Bodyweight must be a valid number in kg.');
      return;
    }
    if (parsedHt !== null && Number.isNaN(parsedHt)) {
      setError('Height must be a valid number in cm.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 13 || parsedAge > 99) {
      setError('Age must be between 13 and 99 years.');
      return;
    }

    const validation = InitializeProfileRequestSchema.safeParse({
      p_username: username,
      p_starter_character_slug: starterSlug,
      p_timezone: getDeviceTimezone(),
      p_weekly_target: weeklyTarget,
      p_experience_level: experience,
      p_primary_goal: goal,
      p_training_environment: environment,
      p_bodyweight_kg: parsedBw,
      p_height_cm: parsedHt,
    });

    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? 'Please check your hunter profile.');
      return;
    }

    setSubmitting(true);
    try {
      await initializeProfile(validation.data);
      if (session?.user.id && parsedBw !== null) {
        await persistStrengthAssessment(session.user.id, {
          experienceLevel: experience,
          bodyweightKg: parsedBw,
          age: Math.round(parsedAge),
          splitPreset: 'ppl',
          splitSchedule: GYM_SPLIT_PRESETS.ppl.schedule,
          prs: {},
          activeCharacterSlug: starterSlug,
        }).catch(() => {});
      }
      await refreshProfile();
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      const lower = rawMessage.toLowerCase();
      if (lower.includes('profiles_username_key') || lower.includes('duplicate key')) {
        setError('That Hunter Username is already taken. Choose another username.');
      } else {
        setError(rawMessage || 'Unable to register hunter profile.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer safeTop>
      <View style={styles.header}>
        <SystemTag label="Profile Setup" tone="cyan" />
        <Text style={styles.title}>Set Up Your Profile</Text>
        <Text style={styles.subtitle}>
          Choose your training baseline and starter companion.
        </Text>
      </View>

      <SystemCard>
        <SystemInput
          label="Hunter Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="e.g. Iron_Kairo"
        />

        <ChipGroup
          label="Training Experience"
          options={EXPERIENCE_OPTIONS}
          value={experience}
          onChange={setExperience}
        />

        <ChipGroup
          label="Primary Fitness Goal"
          options={GOAL_OPTIONS}
          value={goal}
          onChange={setGoal}
        />

        <ChipGroup
          label="Training Environment"
          options={ENVIRONMENT_OPTIONS}
          value={environment}
          onChange={setEnvironment}
        />

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Weekly Workout Target (Days / Week)</Text>
          <View style={styles.chipRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const active = day === weeklyTarget;
              return (
                <Pressable
                  key={day}
                  onPress={() => setWeeklyTarget(day)}
                  style={[styles.dayPill, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{day}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SystemCard>

      <SystemCard>
        <View style={styles.characterHeading}>
          <Text style={styles.groupLabel}>Select Starter Companion</Text>
          <SystemTag label="5 MALE · 5 FEMALE" tone="amber" />
        </View>
        <View style={styles.characterGrid}>
          {STARTER_CHARACTERS.map((char) => {
            const active = char.slug === starterSlug;
            const starterStage = char.stages[0];
            return (
              <Pressable
                key={char.slug}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setStarterSlug(char.slug)}
                style={[styles.charOption, active && styles.charOptionActive]}
              >
                <CharacterArtwork
                  characterName={char.name}
                  stageNumber={starterStage.stageNumber}
                  stageTitle={starterStage.title}
                  assetKey={starterStage.assetKey}
                />
                <View style={styles.charHeader}>
                  <Text style={styles.charName}>{char.name}</Text>
                  <SystemTag label={char.gender.toUpperCase()} tone={active ? 'crimson' : 'neutral'} />
                </View>
                <Text style={styles.charBonus}>
                  {capitalizeLabel(char.archetype)} · +{char.focusBonus.charXpBonusPct}%{' '}
                  {capitalizeLabel(char.focusBonus.category)} XP
                </Text>
                <Text style={styles.charLore}>
                  {getHeroRankSystem(char.slug).inspirationTag}
                </Text>
                <Text style={styles.charLore}>{char.lore}</Text>
              </Pressable>
            );
          })}
        </View>
      </SystemCard>

      <SystemCard>
        <View style={styles.characterHeading}>
          <Text style={styles.groupLabel}>Bodyweight, Age & Starting Rank</Text>
          <RankBadge tier={startingPreview.startingRankTier} />
        </View>
        <View style={styles.metricsRow}>
          <View style={styles.metricCol}>
            <SystemInput
              label="Bodyweight (kg)"
              value={bodyweight}
              onChangeText={setBodyweight}
              keyboardType="decimal-pad"
              placeholder="70"
            />
          </View>
          <View style={styles.metricCol}>
            <SystemInput
              label="Age (Years)"
              value={ageText}
              onChangeText={setAgeText}
              keyboardType="number-pad"
              placeholder="22"
            />
          </View>
          <View style={styles.metricCol}>
            <SystemInput
              label="Height (cm)"
              value={height}
              onChangeText={setHeight}
              keyboardType="decimal-pad"
              placeholder="175"
            />
          </View>
        </View>
        <Text style={styles.charBonus}>{startingPreview.startingRankLabel}</Text>
        <Text style={styles.charLore}>{startingPreview.experienceNote}</Text>
      </SystemCard>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <SystemButton
        label="Complete Setup"
        onPress={handleSubmit}
        loading={submitting}
      />
      <SystemButton label="Sign Out" variant="ghost" onPress={signOut} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, paddingTop: spacing.md },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  group: { gap: spacing.sm },
  groupLabel: { ...typography.label, color: colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  dayPill: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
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
  characterHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  characterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  charOption: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 145,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: spacing.xs + 2,
  },
  charOptionActive: {
    borderColor: colors.cyan,
    backgroundColor: colors.systemBlueMuted,
  },
  charHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  charName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  charBonus: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  charLore: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  metricsRow: { flexDirection: 'row', gap: spacing.md },
  metricCol: { flex: 1 },
  errorText: { ...typography.caption, color: colors.crimsonBright, textAlign: 'center' },
});
