import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { RankBadge } from '@/src/components/SystemBadge';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function ProfileScreen() {
  const { session, profile, signOut } = useAuth();
  if (!profile) return null;

  return (
    <ScreenContainer>
      <SystemCard accent="crimson">
        <View style={styles.row}>
          <View>
            <Text style={styles.eyebrow}>HUNTER LICENSE</Text>
            <Text style={styles.username}>{profile.username}</Text>
            <Text style={styles.email}>{session?.user.email ?? ''}</Text>
          </View>
          <RankBadge tier={profile.rank_tier} />
        </View>
      </SystemCard>

      <SystemCard>
        <Text style={styles.cardHeading}>Training Profile</Text>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Experience</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.experience_level)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Primary Goal</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.primary_goal)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Environment</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.training_environment)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Weekly Target</Text>
          <Text style={styles.v}>{profile.weekly_target} workouts / week</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Streak Freezes</Text>
          <Text style={styles.v}>{profile.streak_freezes}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Training Shards</Text>
          <Text style={styles.v}>{formatNumber(profile.training_shards)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Timezone</Text>
          <Text style={styles.v}>{profile.timezone}</Text>
        </View>
      </SystemCard>

      <SystemButton label="Sign Out" variant="secondary" onPress={signOut} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  eyebrow: { ...typography.label, color: colors.crimsonBright },
  username: { ...typography.h1, color: colors.textPrimary },
  email: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  cardHeading: { ...typography.label, color: colors.textSecondary },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  k: { ...typography.body, color: colors.textSecondary },
  v: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
});
