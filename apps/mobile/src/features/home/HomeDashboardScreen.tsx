import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getLevelProgressRatio, xpRequiredForLevel } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { formatDurationClock, formatNumber } from '@/src/utilities/format';

export function HomeDashboardScreen() {
  const router = useRouter();
  const { profile, activeQuests } = useAuth();
  const { session, elapsedSeconds } = useWorkoutSession();

  if (!profile) return null;

  const neededXp = xpRequiredForLevel(profile.account_level);
  const progress = getLevelProgressRatio(profile.account_xp, profile.account_level);
  const dailyQuests = activeQuests.filter((q) => q.cadence === 'daily');

  return (
    <ScreenContainer>
      <SystemCard accent="crimson">
        <View style={styles.topRow}>
          <View>
            <Text style={styles.systemEyebrow}>HUNTER STATUS</Text>
            <Text style={styles.username}>{profile.username}</Text>
          </View>
          <RankBadge tier={profile.rank_tier} />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>Lv. {profile.account_level}</Text>
            <Text style={styles.statLabel}>Account Level</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{profile.current_streak_weeks}w</Text>
            <Text style={styles.statLabel}>Weekly Streak</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{formatNumber(profile.training_shards)}</Text>
            <Text style={styles.statLabel}>Shards</Text>
          </View>
        </View>

        <SystemProgressBar
          label="Rank Progression XP"
          valueText={`${formatNumber(profile.account_xp)} / ${formatNumber(neededXp)} XP`}
          progress={progress}
        />
      </SystemCard>

      <SystemCard>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {session ? 'Session In Progress' : 'Ready to Train'}
          </Text>
          <SystemTag
            label={session ? formatDurationClock(elapsedSeconds) : `${profile.weekly_target}d / wk goal`}
            tone={session ? 'amber' : 'cyan'}
          />
        </View>
        <Text style={styles.muted}>
          {session
            ? `${session.title} (${session.status.toUpperCase()}) is saved locally on your device.`
            : 'Choose a Gym or Home routine—or log a custom session—to earn verified XP and advance your active companion.'}
        </Text>
        <SystemButton
          label={session ? 'Resume Active Workout' : 'Open Workout Hub'}
          onPress={() => router.push(session ? '/workout/active' : '/(tabs)/workout')}
        />
      </SystemCard>

      <SystemCard>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily Quests</Text>
          <SystemTag label={`${dailyQuests.length} Active`} tone="amber" />
        </View>
        {dailyQuests.length === 0 ? (
          <Text style={styles.muted}>No active daily quests synced yet.</Text>
        ) : (
          dailyQuests.map((q) => (
            <View key={q.user_quest_id} style={styles.questItem}>
              <SystemProgressBar
                label={q.title}
                valueText={`${Math.min(q.progress_value, q.target_value)} / ${q.target_value}`}
                progress={q.progress_value / q.target_value}
                fillColor={q.completed_at ? colors.emerald : colors.amber}
              />
            </View>
          ))
        )}
        <SystemButton
          label="View All Quests"
          variant="secondary"
          onPress={() => router.push('/(tabs)/quests')}
        />
      </SystemCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  systemEyebrow: { ...typography.label, color: colors.crimsonBright },
  username: { ...typography.h1, color: colors.textPrimary, marginTop: 2 },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.bgPrimary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: 2,
  },
  statValue: { ...typography.h2, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { ...typography.h3, color: colors.textPrimary },
  muted: { ...typography.body, color: colors.textSecondary },
  questItem: { paddingTop: spacing.xs },
});
