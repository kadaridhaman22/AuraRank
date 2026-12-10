import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IDEMPOTENT_REPLAY_NOTICE } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock, formatNumber } from '@/src/utilities/format';

export function WorkoutCompletionScreen() {
  const router = useRouter();
  const { lastCompletion, clearLastCompletion } = useWorkoutSession();

  if (!lastCompletion) {
    return (
      <ScreenContainer>
        <SystemCard>
          <Text style={styles.title}>Session Summary Unavailable</Text>
          <SystemButton
            label="Return to Dashboard"
            onPress={() => router.replace('/(tabs)')}
          />
        </SystemCard>
      </ScreenContainer>
    );
  }

  const { response } = lastCompletion;
  const achievements = response.achievements_unlocked ?? [];

  const handleReturn = () => {
    clearLastCompletion();
    router.replace('/(tabs)');
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <SystemTag
          label={
            response.validation_status === 'valid'
              ? 'GATE CLEARED'
              : capitalizeLabel(response.validation_status)
          }
          tone={response.xp_awarded > 0 ? 'emerald' : 'amber'}
        />
        <Text style={styles.title}>{lastCompletion.title}</Text>
        <Text style={styles.subtitle}>Workout recorded and verified by server.</Text>
      </View>

      {response.status === 'idempotent_replay' ? (
        <SystemCard accent="amber">
          <Text style={styles.subtitle}>{IDEMPOTENT_REPLAY_NOTICE}</Text>
        </SystemCard>
      ) : null}

      {lastCompletion.syncWarning ? (
        <SystemCard accent="amber">
          <Text style={styles.subtitle}>{lastCompletion.syncWarning}</Text>
        </SystemCard>
      ) : null}

      <SystemCard accent="crimson">
        <View style={styles.row}>
          <View>
            <Text style={styles.eyebrow}>XP AWARDED</Text>
            <Text style={styles.xpValue}>+{formatNumber(response.xp_awarded)} XP</Text>
          </View>
          <RankBadge tier={response.rank_tier} />
        </View>

        <View style={styles.grid}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>
              {formatDurationClock(lastCompletion.durationSeconds)}
            </Text>
            <Text style={styles.statLabel}>Duration</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{lastCompletion.exerciseCount}</Text>
            <Text style={styles.statLabel}>Exercises</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{lastCompletion.completedSets}</Text>
            <Text style={styles.statLabel}>Sets</Text>
          </View>
        </View>
      </SystemCard>

      <SystemCard>
        <Text style={styles.sectionHeading}>Progression Update</Text>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Account Level</Text>
          <Text style={styles.v}>
            Lv. {response.account_level} ({response.rank_tier}-Rank)
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Companion XP Gained</Text>
          <Text style={styles.v}>+{formatNumber(response.char_xp_gained ?? 0)} XP</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Companion Level</Text>
          <Text style={styles.v}>Lv. {response.char_level ?? 1}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Personal Records Hit</Text>
          <Text style={styles.v}>{response.prs_hit ?? 0}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Weekly Streak</Text>
          <Text style={styles.v}>{response.streak_weeks} weeks</Text>
        </View>
        {lastCompletion.totalVolumeKg > 0 ? (
          <View style={styles.kvRow}>
            <Text style={styles.k}>Total Volume</Text>
            <Text style={styles.v}>{formatNumber(lastCompletion.totalVolumeKg)} kg</Text>
          </View>
        ) : null}
      </SystemCard>

      {achievements.length > 0 ? (
        <SystemCard accent="amber">
          <Text style={styles.sectionHeading}>Achievements Unlocked</Text>
          {achievements.map((ach) => (
            <View key={ach.achievement_id} style={styles.achRow}>
              <Text style={styles.achTitle}>{ach.title}</Text>
              <SystemTag
                label={`+${ach.reward_account_xp} XP • +${ach.reward_shards} Shards`}
                tone="amber"
              />
            </View>
          ))}
        </SystemCard>
      ) : null}

      <SystemButton
        label="Share Victory to Instagram Story"
        onPress={() => router.push('/share?mode=workout')}
      />
      <SystemButton label="Back to Dashboard" variant="secondary" onPress={handleReturn} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, paddingTop: spacing.md },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { ...typography.label, color: colors.crimsonBright },
  xpValue: { fontSize: 32, fontWeight: '800', color: colors.textPrimary },
  grid: { flexDirection: 'row', gap: spacing.sm },
  statBox: {
    flex: 1,
    backgroundColor: colors.bgPrimary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: 2,
  },
  statNum: { ...typography.h2, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  sectionHeading: { ...typography.label, color: colors.textSecondary },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  k: { ...typography.body, color: colors.textSecondary },
  v: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  achRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  achTitle: { ...typography.h3, color: colors.textPrimary },
});
