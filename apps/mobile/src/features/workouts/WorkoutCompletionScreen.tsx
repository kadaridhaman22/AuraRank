import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { IDEMPOTENT_REPLAY_NOTICE } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock, formatNumber } from '@/src/utilities/format';

export function WorkoutCompletionScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { lastCompletion, clearLastCompletion } = useWorkoutSession();
  const reducedMotion = useReducedMotion();
  const xpReveal = useSharedValue(reducedMotion ? 1 : 0);
  const badgeScale = useSharedValue(reducedMotion ? 1 : 0.7);

  useEffect(() => {
    if (!lastCompletion) return;
    if (reducedMotion) {
      xpReveal.value = 1;
      badgeScale.value = 1;
      return;
    }
    xpReveal.value = 0;
    badgeScale.value = 0.7;
    xpReveal.value = withDelay(
      80,
      withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }),
    );
    badgeScale.value = withSpring(1, { damping: 14, stiffness: 220 });
  }, [badgeScale, lastCompletion, reducedMotion, xpReveal]);

  const xpPopStyle = useAnimatedStyle(() => ({
    opacity: xpReveal.value,
    transform: [{ translateY: (1 - xpReveal.value) * 8 }],
  }));

  const heroBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  if (!lastCompletion) {
    return (
      <ScreenContainer safeTop>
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
  const username = profile?.username ?? 'Hunter';

  const handleReturn = () => {
    clearLastCompletion();
    router.replace('/(tabs)');
  };

  return (
    <ScreenContainer safeTop>
      <View style={styles.header}>
        <Animated.View style={[styles.congratsPill, heroBadgeStyle]}>
          <Ionicons name="checkmark-circle" size={20} color={colors.emerald} />
          <Text style={styles.congratsPillText}>Congratulations, {username}!</Text>
        </Animated.View>
        <SystemTag
          label={
            response.validation_status === 'valid'
              ? 'Workout Completed'
              : capitalizeLabel(response.validation_status)
          }
          tone={response.xp_awarded > 0 ? 'emerald' : 'amber'}
        />
        <Text style={styles.title}>{lastCompletion.title}</Text>
        <Text style={styles.subtitle}>
          Great work today—your session, XP, and quests have been recorded.
        </Text>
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

      <SystemCard accent="cyan" delayMs={60}>
        <SystemWindowHeader
          title="Workout Summary"
          tone="cyan"
          rightSlot={<RankBadge tier={response.rank_tier} />}
        />
        <View style={styles.row}>
          <Animated.View style={xpPopStyle}>
            <Text style={styles.eyebrow}>XP Awarded</Text>
            <Text style={styles.xpValue}>+{formatNumber(response.xp_awarded)} XP</Text>
          </Animated.View>
          <SystemTag label={`Lv. ${response.account_level}`} tone="cyan" />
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

      <SystemCard delayMs={140}>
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
        <SystemCard accent="amber" delayMs={220}>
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
        label="Add to Instagram Story (9:16 PNG)"
        onPress={() => router.push('/share?mode=workout')}
      />
      <SystemButton label="Back to Dashboard" variant="secondary" onPress={handleReturn} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs + 2, paddingTop: spacing.md },
  congratsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    alignSelf: 'flex-start',
    backgroundColor: colors.emeraldMuted,
    borderWidth: 1,
    borderColor: 'rgba(48, 209, 88, 0.35)',
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    marginBottom: 2,
  },
  congratsPillText: {
    ...typography.caption,
    color: colors.emerald,
    fontWeight: '700',
  },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { ...typography.label, color: colors.cyanBright },
  xpValue: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  grid: { flexDirection: 'row', gap: spacing.sm },
  statBox: {
    flex: 1,
    backgroundColor: colors.surfaceInput,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: 2,
  },
  statNum: {
    ...typography.h2,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  sectionHeading: { ...typography.label, color: colors.textSecondary },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  k: { ...typography.body, color: colors.textSecondary },
  v: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  achRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  achTitle: { ...typography.h3, color: colors.textPrimary },
});
