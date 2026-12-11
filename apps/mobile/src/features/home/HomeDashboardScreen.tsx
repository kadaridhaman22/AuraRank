import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  CHARACTER_CATALOG,
  classifyBodyweight,
  evaluateStartingRank,
  getHeroRankInfo,
  getLevelProgressRatio,
  getTodaySplitFocus,
  xpRequiredForLevel,
  type SavedStrengthAssessment,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import { loadSavedStrengthAssessment } from '@/src/features/ranking/rankingStorage';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { formatDurationClock, formatNumber } from '@/src/utilities/format';

export function HomeDashboardScreen() {
  const { profile } = useAuth();
  return <HomeDashboardForProfile key={profile?.id ?? 'signed-out'} />;
}

function HomeDashboardForProfile() {
  const router = useRouter();
  const { profile, activeQuests } = useAuth();
  const { session, elapsedSeconds } = useWorkoutSession();
  const [assessment, setAssessment] = useState<SavedStrengthAssessment | null>(null);
  const profileId = profile?.id ?? null;
  const assessmentSeqRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      const targetId = profile.id;
      const seq = ++assessmentSeqRef.current;
      void loadSavedStrengthAssessment(profile)
        .then((loaded) => {
          if (seq !== assessmentSeqRef.current || targetId !== profileId) return;
          setAssessment(loaded);
        })
        .catch(() => {});
    }, [profile, profileId]),
  );

  if (!profile) return null;

  const neededXp = xpRequiredForLevel(profile.account_level);
  const progress = getLevelProgressRatio(profile.account_xp, profile.account_level);
  const dailyQuests = activeQuests.filter((q) => q.cadence === 'daily');

  const startingBaseline = evaluateStartingRank({
    experienceLevel: profile.experience_level,
    bodyweightKg: profile.bodyweight_kg ?? 70,
    age: profile.age ?? 22,
  });
  const strengthRankTier = assessment?.result.calibratedRankTier ?? startingBaseline.startingRankTier;
  const activeHeroSlugForRank = assessment?.result.closestHeroMatch.slug ?? 'kairo-vanguard';
  const heroRankBadge = getHeroRankInfo(activeHeroSlugForRank, strengthRankTier);
  const matchedHero = CHARACTER_CATALOG.find((character) => character.slug === activeHeroSlugForRank) ?? CHARACTER_CATALOG[0]!;
  const matchedHeroStageNumber = assessment?.result.closestHeroMatch.matchedStage ?? 1;
  const matchedHeroStage = matchedHero.stages[matchedHeroStageNumber - 1] ?? matchedHero.stages[0];
  const strengthRankTitle =
    assessment?.result.calibratedRankTitle ?? heroRankBadge.title;
  const weightClassLabel =
    assessment?.result.weightCategoryLabel ??
    (profile.bodyweight_kg
      ? `${profile.bodyweight_kg} kg · ${classifyBodyweight(profile.bodyweight_kg).rangeLabel}`
      : 'Bodyweight not set');
  const todaySplit = assessment
    ? getTodaySplitFocus(assessment.input.splitSchedule)
    : null;
  const matchedHeroText = assessment
    ? `${assessment.result.closestHeroMatch.name} · Stage ${assessment.result.closestHeroMatch.matchedStage} (${assessment.result.closestHeroMatch.matchedStageTitle})`
    : 'Enter Chest & Back PRs to benchmark your strength against all 10 heroes.';

  return (
    <ScreenContainer>
      <SystemCard accent="crimson" style={styles.heroCard}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.systemEyebrow}>HUNTER STATUS</Text>
            <Text style={styles.username}>{profile.username}</Text>
          </View>
          <RankBadge tier={profile.rank_tier} />
        </View>

        <View style={styles.heroFeatureRow}>
          <View style={styles.heroPortrait}>
            <CharacterArtwork
              characterName={matchedHero.name}
              stageNumber={matchedHeroStage.stageNumber}
              stageTitle={matchedHeroStage.title}
              assetKey={matchedHeroStage.assetKey}
            />
          </View>
          <View style={styles.heroInfo}>
            <SystemTag label="HERO MATCH" tone="crimson" />
            <Text style={styles.heroName}>{matchedHero.name.split(',')[0]}</Text>
            <Text style={styles.heroSubtitle}>
              {matchedHero.archetype.toUpperCase()} · STAGE {matchedHeroStageNumber}
            </Text>
            <Text numberOfLines={3} style={styles.heroLore}>{matchedHero.lore}</Text>
          </View>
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
          label="Account XP"
          valueText={`${formatNumber(profile.account_xp)} / ${formatNumber(neededXp)} XP`}
          progress={progress}
        />
      </SystemCard>

      <SystemCard accent="amber">
        <View style={styles.sectionHeader}>
          <View style={styles.strengthHead}>
            <Text style={styles.systemEyebrow}>STRENGTH & HERO CALIBRATION</Text>
            <Text style={styles.sectionTitle}>{strengthRankTitle}</Text>
          </View>
          <RankBadge tier={strengthRankTier} label={heroRankBadge.shortLabel} />
        </View>

        <View style={styles.strengthMetaRow}>
          <SystemTag label={weightClassLabel} tone="cyan" />
          {todaySplit ? (
            <SystemTag label={`Today: ${todaySplit.focus}`} tone="amber" />
          ) : (
            <SystemTag label="Split Not Set" tone="neutral" />
          )}
        </View>

        <Text style={styles.muted}>{matchedHeroText}</Text>

        <SystemButton
          label={assessment?.result.hasLiftPrs ? 'Update BW, Split & Hero Match' : 'Set Bodyweight, Split & Lift PRs'}
          variant="secondary"
          onPress={() => router.push('/ranking')}
        />
        <SystemButton
          label="Share 9:16 Hunter Story"
          variant="ghost"
          onPress={() => router.push('/share?mode=rank')}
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
  heroCard: { borderColor: colors.crimsonMuted },
  heroFeatureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  heroPortrait: { width: 126, flexShrink: 0 },
  heroInfo: { flex: 1, alignItems: 'flex-start', gap: spacing.xs },
  heroName: { ...typography.h2, color: colors.textPrimary, fontSize: 23 },
  heroSubtitle: { ...typography.label, color: colors.crimsonBright, fontSize: 10 },
  heroLore: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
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
  strengthHead: { flex: 1, gap: 2 },
  strengthMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  muted: { ...typography.body, color: colors.textSecondary },
  questItem: { paddingTop: spacing.xs },
});
