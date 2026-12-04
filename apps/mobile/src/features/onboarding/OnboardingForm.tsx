import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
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
import { SystemTag } from '@/src/components/SystemBadge';
import {
  ENVIRONMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  STARTER_CHARACTERS,
} from '@/src/features/onboarding/constants';
import { initializeProfile } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { getDeviceTimezone } from '@/src/utilities/format';

function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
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
  const { refreshProfile, signOut } = useAuth();
  const [username, setUsername] = useState('');
  const [experience, setExperience] = useState<ExperienceLevel>('beginner');
  const [goal, setGoal] = useState<PrimaryGoal>('general_fitness');
  const [environment, setEnvironment] = useState<TrainingEnvironment>('gym');
  const [weeklyTarget, setWeeklyTarget] = useState<number>(3);
  const [starterSlug, setStarterSlug] = useState<StarterCharacterSlug>('kairo-vanguard');
  const [bodyweight, setBodyweight] = useState('');
  const [height, setHeight] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    const parsedBw = bodyweight.trim() ? Number(bodyweight.trim()) : null;
    const parsedHt = height.trim() ? Number(height.trim()) : null;

    if (parsedBw !== null && Number.isNaN(parsedBw)) {
      setError('Bodyweight must be a valid number in kg.');
      return;
    }
    if (parsedHt !== null && Number.isNaN(parsedHt)) {
      setError('Height must be a valid number in cm.');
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
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register hunter profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <SystemTag label="SYSTEM AWAKENING" tone="crimson" />
        <Text style={styles.title}>Register Your Hunter Profile</Text>
        <Text style={styles.subtitle}>
          Configure your training baseline and bond with your starter companion.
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
        <Text style={styles.groupLabel}>Select Starter Companion</Text>
        {STARTER_CHARACTERS.map((char) => {
          const active = char.slug === starterSlug;
          return (
            <Pressable
              key={char.slug}
              onPress={() => setStarterSlug(char.slug)}
              style={[styles.charOption, active && styles.charOptionActive]}
            >
              <View style={styles.charHeader}>
                <Text style={styles.charName}>{char.name}</Text>
                <SystemTag label={char.archetype} tone={active ? 'crimson' : 'neutral'} />
              </View>
              <Text style={styles.charBonus}>{char.bonus}</Text>
              <Text style={styles.charLore}>{char.lore}</Text>
            </Pressable>
          );
        })}
      </SystemCard>

      <SystemCard>
        <Text style={styles.groupLabel}>Optional Biometrics (Strictly Private)</Text>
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
              label="Height (cm)"
              value={height}
              onChangeText={setHeight}
              keyboardType="decimal-pad"
              placeholder="175"
            />
          </View>
        </View>
      </SystemCard>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <SystemButton
        label="Awaken Hunter Account"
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
    borderRadius: radii.md,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  dayPill: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: {
    backgroundColor: colors.crimsonMuted,
    borderColor: colors.crimsonBright,
  },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  chipTextActive: { color: colors.textPrimary },
  charOption: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: spacing.xs + 2,
  },
  charOptionActive: {
    borderColor: colors.crimsonBright,
    backgroundColor: colors.crimsonMuted,
  },
  charHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  charName: { ...typography.h3, color: colors.textPrimary },
  charBonus: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  charLore: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  metricsRow: { flexDirection: 'row', gap: spacing.md },
  metricCol: { flex: 1 },
  errorText: { ...typography.caption, color: colors.crimsonBright, textAlign: 'center' },
});
