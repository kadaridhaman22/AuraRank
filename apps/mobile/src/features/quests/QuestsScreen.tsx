import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Achievement, UserAchievement } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import {
  claimAchievement,
  claimQuest,
  fetchAchievementsCatalog,
  fetchUserAchievements,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';

export function QuestsScreen() {
  const { profile, activeQuests, refreshProfile, refreshQuests } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlocked, setUnlocked] = useState<UserAchievement[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const profileId = profile?.id ?? null;
  const profileIdRef = useRef<string | null>(profileId);

  useEffect(() => {
    profileIdRef.current = profileId;
    setUnlocked([]);
    setError(null);
    setBusyId(null);

    if (!profileId) {
      setAchievements([]);
      return;
    }

    let active = true;
    const targetId = profileId;
    Promise.all([fetchAchievementsCatalog(), fetchUserAchievements(targetId)])
      .then(([catalog, userAch]) => {
        if (!active || targetId !== profileIdRef.current) return;
        setAchievements(catalog);
        setUnlocked(userAch);
      })
      .catch(() => {
        // Non-fatal in foundation view
      });
    return () => {
      active = false;
    };
  }, [profileId]);

  const handleClaimQuest = async (userQuestId: string) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setBusyId(userQuestId);
    setError(null);
    try {
      await claimQuest(userQuestId);
      if (targetId !== profileIdRef.current) return;
      await refreshProfile();
      await refreshQuests();
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to claim quest.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setBusyId(null);
      }
    }
  };

  const handleClaimAchievement = async (userAchievementId: string) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setBusyId(userAchievementId);
    setError(null);
    try {
      await claimAchievement(userAchievementId);
      if (targetId !== profileIdRef.current) return;
      await refreshProfile();
      const updated = await fetchUserAchievements(targetId);
      if (targetId === profileIdRef.current) {
        setUnlocked(updated);
      }
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to claim achievement.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setBusyId(null);
      }
    }
  };

  return (
    <ScreenContainer>
      {error ? (
        <SystemCard accent="crimson">
          <Text style={styles.error}>{error}</Text>
        </SystemCard>
      ) : null}

      <Text style={styles.sectionHeading}>Active Quests</Text>
      {activeQuests.length === 0 ? (
        <SystemCard>
          <Text style={styles.body}>No active quests synced yet.</Text>
        </SystemCard>
      ) : (
        activeQuests.map((q) => (
          <SystemCard key={q.user_quest_id}>
            <View style={styles.row}>
              <Text style={styles.itemTitle}>{q.title}</Text>
              <SystemTag
                label={q.cadence}
                tone={q.cadence === 'daily' ? 'cyan' : 'amber'}
              />
            </View>
            <Text style={styles.body}>{q.description}</Text>
            <SystemProgressBar
              label={`Reward: +${q.reward_account_xp} XP • +${q.reward_shards} Shards`}
              valueText={`${Math.min(q.progress_value, q.target_value)} / ${q.target_value}`}
              progress={q.progress_value / q.target_value}
              fillColor={q.completed_at ? colors.emerald : colors.crimson}
            />
            {q.claimed_at ? (
              <SystemTag label="CLAIMED" tone="emerald" />
            ) : q.completed_at ? (
              <SystemButton
                label="Claim Reward"
                loading={busyId === q.user_quest_id}
                onPress={() => handleClaimQuest(q.user_quest_id)}
              />
            ) : null}
          </SystemCard>
        ))
      )}

      <Text style={styles.sectionHeading}>Hunter Achievements</Text>
      {achievements.map((ach) => {
        const ua = unlocked.find((u) => u.achievement_id === ach.id);
        return (
          <SystemCard key={ach.id}>
            <View style={styles.row}>
              <Text style={styles.itemTitle}>{ach.title}</Text>
              {ua?.claimed_at ? (
                <SystemTag label="CLAIMED" tone="emerald" />
              ) : ua ? (
                <SystemTag label="UNLOCKED" tone="amber" />
              ) : (
                <SystemTag label="LOCKED" />
              )}
            </View>
            <Text style={styles.body}>{ach.description}</Text>
            <Text style={styles.reward}>
              +{ach.reward_account_xp} XP • +{ach.reward_shards} Shards
            </Text>
            {ua && !ua.claimed_at ? (
              <SystemButton
                label="Claim Achievement"
                loading={busyId === ua.id}
                onPress={() => handleClaimAchievement(ua.id)}
              />
            ) : null}
          </SystemCard>
        );
      })}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionHeading: { ...typography.label, color: colors.textSecondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  itemTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  body: { ...typography.body, color: colors.textSecondary },
  reward: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  error: { ...typography.body, color: colors.crimsonBright },
});
