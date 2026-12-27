import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  CHARACTER_CATALOG,
  classifyBodyweight,
  evaluateStartingRank,
  getCharacterQuestProfile,
  getHeroRankInfo,
  getLevelProgressRatio,
  getTodaySplitFocus,
  splitQuestsByCharacter,
  xpRequiredForLevel,
  type CharacterCatalogEntry,
  type SavedStrengthAssessment,
  type UserCharacter,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import { loadSavedStrengthAssessment } from '@/src/features/ranking/rankingStorage';
import { fetchCharactersCatalog, fetchUserCharacters } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock, formatNumber } from '@/src/utilities/format';

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeDashboardScreen() {
  const { profile } = useAuth();
  return <HomeDashboardForProfile key={profile?.id ?? 'signed-out'} />;
}

interface EquippedCompanionSnapshot {
  catalog: CharacterCatalogEntry;
  userChar: UserCharacter | null;
  stageNumber: 1 | 2 | 3;
  stageTitle: string;
  assetKey: string;
}

function HomeDashboardForProfile() {
  const router = useRouter();
  const { profile, activeQuests } = useAuth();
  const { session, elapsedSeconds } = useWorkoutSession();
  const [assessment, setAssessment] = useState<SavedStrengthAssessment | null>(null);
  const [equippedCompanion, setEquippedCompanion] = useState<EquippedCompanionSnapshot | null>(
    null,
  );
  const profileId = profile?.id ?? null;
  const profileIdRef = useRef<string | null>(profileId);
  const assessmentSeqRef = useRef(0);

  useEffect(() => {
    profileIdRef.current = profileId;
  }, [profileId]);

  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      const targetId = profile.id;
      const seq = ++assessmentSeqRef.current;

      void Promise.all([
        loadSavedStrengthAssessment(profile).catch(() => null),
        fetchCharactersCatalog().catch(() => []),
        fetchUserCharacters(targetId).catch(() => []),
      ]).then(([loaded, catalog, owned]) => {
        if (seq !== assessmentSeqRef.current || targetId !== profileIdRef.current) return;
        setAssessment(loaded);

        const activeUserChar =
          owned.find((entry) => entry.id === profile.active_character_id) ?? owned[0] ?? null;
        const matchedServerChar = activeUserChar
          ? catalog.find((entry) => entry.id === activeUserChar.character_id)
          : undefined;
        const fallbackSlug =
          loaded?.input.activeCharacterSlug ?? CHARACTER_CATALOG[0]!.slug;
        const localCatalog =
          CHARACTER_CATALOG.find(
            (entry) => entry.slug === (matchedServerChar?.slug ?? fallbackSlug),
          ) ?? CHARACTER_CATALOG[0]!;
        const stageNum: 1 | 2 | 3 =
          activeUserChar?.current_stage === 3
            ? 3
            : activeUserChar?.current_stage === 2
              ? 2
              : 1;
        const stageMeta = localCatalog.stages[stageNum - 1] ?? localCatalog.stages[0];

        setEquippedCompanion({
          catalog: localCatalog,
          userChar: activeUserChar,
          stageNumber: stageNum,
          stageTitle: stageMeta.title,
          assetKey: stageMeta.assetKey,
        });
      });
    }, [profile]),
  );

  if (!profile) return null;

  const neededXp = xpRequiredForLevel(profile.account_level);
  const progress = getLevelProgressRatio(profile.account_xp, profile.account_level);

  const startingBaseline = evaluateStartingRank({
    experienceLevel: profile.experience_level,
    bodyweightKg: profile.bodyweight_kg ?? 70,
    age: profile.age ?? 22,
  });
  const strengthRankTier = assessment?.result.calibratedRankTier ?? startingBaseline.startingRankTier;
  const activeHeroSlugForRank =
    equippedCompanion?.catalog.slug ??
    assessment?.result.closestHeroMatch.slug ??
    'kairo-vanguard';
  const heroRankBadge = getHeroRankInfo(activeHeroSlugForRank, strengthRankTier);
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

  const companion = equippedCompanion;
  const companionLevel = companion?.userChar?.char_level ?? 1;
  const companionXp = companion?.userChar?.char_xp ?? 0;

  const questProfile = getCharacterQuestProfile(activeHeroSlugForRank);
  const splitQuests = splitQuestsByCharacter({
    characterSlug: activeHeroSlugForRank,
    activeQuests,
    userCharacter: companion?.userChar ?? null,
    availableShards: profile.training_shards,
  });
  const previewQuests = [
    ...splitQuests.characterQuests.filter((q) => q.cadence === 'daily'),
    ...splitQuests.sharedQuests.filter((q) => q.cadence === 'daily'),
  ];

  const greetingText = getTimeOfDayGreeting();

  return (
    <ScreenContainer>
      {/* Always-visible Apple Fitness Greeting Header */}
      <View style={styles.greetingHeader}>
        <View style={styles.greetingRow}>
          <View style={styles.greetingCol}>
            <Text style={styles.greetingEyebrow}>{greetingText}</Text>
            <Text style={styles.greetingName} numberOfLines={1}>
              {profile.username}
            </Text>
          </View>
          <RankBadge tier={profile.rank_tier} />
        </View>
        <View style={styles.greetingBubble}>
          <Ionicons name="sparkles" size={16} color={colors.gold} />
          <Text style={styles.greetingCoachText}>{questProfile.greetingLine}</Text>
        </View>
      </View>

      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="Summary"
          tone="cyan"
          rightSlot={<SystemTag label={`Lv. ${profile.account_level}`} tone="cyan" />}
        />

        {companion ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/characters')}
            style={({ pressed }) => [styles.companionSpotlight, pressed && styles.spotlightPressed]}
          >
            <CharacterArtwork
              characterName={companion.catalog.name}
              stageNumber={companion.stageNumber}
              stageTitle={companion.stageTitle}
              assetKey={companion.assetKey}
              compact
            />
            <View style={styles.companionMeta}>
              <View style={styles.companionHeaderRow}>
                <SystemTag
                  label={`+${companion.catalog.focusBonus.charXpBonusPct}% ${capitalizeLabel(
                    companion.catalog.focusBonus.category,
                  )} XP`}
                  tone="cyan"
                />
                <Text style={styles.companionAction}>Roster ›</Text>
              </View>
              <Text style={styles.companionName} numberOfLines={1}>
                {companion.catalog.name}
              </Text>
              <Text style={styles.companionStage} numberOfLines={1}>
                Stage {companion.stageNumber} · {companion.stageTitle}
              </Text>
              <SystemProgressBar
                label={`Companion Lv. ${companionLevel}`}
                valueText={`${formatNumber(companionXp)} / ${formatNumber(
                  xpRequiredForLevel(companionLevel),
                )}`}
                progress={getLevelProgressRatio(companionXp, companionLevel)}
                fillColor={colors.cyan}
              />
            </View>
          </Pressable>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>Lv. {profile.account_level}</Text>
            <Text style={styles.statLabel}>Level</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{profile.current_streak_weeks}w</Text>
            <Text style={styles.statLabel}>Streak</Text>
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
          fillColor={colors.systemBlueBright}
        />
      </SystemCard>

      <SystemCard accent="cobalt" delayMs={35}>
        <SystemWindowHeader
          title="Strength Rank"
          tone="cyan"
          rightSlot={<RankBadge tier={strengthRankTier} label={heroRankBadge.shortLabel} />}
        />

        <Text style={styles.sectionTitle}>{strengthRankTitle}</Text>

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
          label="Share 9:16 Instagram Story"
          variant="ghost"
          onPress={() => router.push('/share?mode=rank')}
        />
      </SystemCard>

      <SystemCard accent={session ? 'amber' : 'none'} delayMs={70}>
        <SystemWindowHeader
          title={session ? 'Active Workout' : 'Training'}
          tone={session ? 'amber' : 'cyan'}
          rightSlot={
            <SystemTag
              label={session ? formatDurationClock(elapsedSeconds) : `${profile.weekly_target}d / wk goal`}
              tone={session ? 'amber' : 'cyan'}
            />
          }
        />
        <Text style={styles.sectionTitle}>
          {session ? 'Session In Progress' : 'Ready to Train'}
        </Text>
        <Text style={styles.muted}>
          {session
            ? `${session.title} (${capitalizeLabel(session.status)}) is saved locally on your device.`
            : 'Choose a Gym or Home routine—or log a custom session—to earn XP and level up your companion.'}
        </Text>
        <SystemButton
          label={session ? 'Resume Active Workout' : 'Start Workout'}
          onPress={() => router.push(session ? '/workout/active' : '/(tabs)/workout')}
        />
      </SystemCard>

      <SystemCard accent="cyan" delayMs={105}>
        <SystemWindowHeader
          title={`${companion ? companion.catalog.name.split(',')[0] : 'Companion'} Daily Quests`}
          tone="cyan"
          rightSlot={<SystemTag label={`${previewQuests.length} Active`} tone="cyan" />}
        />
        {splitQuests.dailyTasks.slice(0, 2).map((task) => (
          <View key={task.id} style={styles.taskRow}>
            <View style={styles.taskDot} />
            <View style={styles.taskCol}>
              <Text style={styles.taskTitle}>{task.title}</Text>
              <Text style={styles.taskSub}>{task.description}</Text>
            </View>
            <SystemTag label={task.targetText} tone="amber" />
          </View>
        ))}

        {previewQuests.length === 0 ? (
          <Text style={styles.muted}>No active daily quests synced yet.</Text>
        ) : (
          previewQuests.map((q) => {
            const done = Boolean(q.completed_at);
            return (
              <View key={q.user_quest_id} style={styles.questItem}>
                <View style={styles.questRowHeader}>
                  <View style={[styles.questCheck, done && styles.questCheckDone]}>
                    <Text style={[styles.questCheckMark, done && styles.questCheckMarkDone]}>
                      {done ? '✓' : ''}
                    </Text>
                  </View>
                  <Text style={styles.questTitle} numberOfLines={1}>
                    {q.title}
                  </Text>
                  <Text style={[styles.questBracketCount, done && styles.questBracketDone]}>
                    {Math.min(q.progress_value, q.target_value)} / {q.target_value}
                  </Text>
                </View>
                <SystemProgressBar
                  progress={q.progress_value / Math.max(q.target_value, 1)}
                  fillColor={done ? colors.emerald : colors.systemBlueBright}
                />
              </View>
            );
          })
        )}
        <SystemButton
          label="View Quests by Companion"
          variant="secondary"
          onPress={() => router.push('/(tabs)/quests')}
        />
      </SystemCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  greetingHeader: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  greetingCol: { flex: 1 },
  greetingEyebrow: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  greetingName: {
    ...typography.h1,
    fontSize: 32,
    color: colors.textPrimary,
  },
  greetingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceCard,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  greetingCoachText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 18,
  },
  companionSpotlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  spotlightPressed: { opacity: 0.9 },
  companionMeta: { flex: 1, gap: spacing.xs + 1 },
  companionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  companionAction: { ...typography.caption, color: colors.systemBlueBright, fontWeight: '600' },
  companionName: { ...typography.h3, color: colors.textPrimary },
  companionStage: { ...typography.caption, color: colors.amber, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.surfaceInput,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: 2,
  },
  statValue: {
    ...typography.h2,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: { ...typography.h3, color: colors.textPrimary },
  strengthMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  muted: { ...typography.body, color: colors.textSecondary },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  taskDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.amber,
  },
  taskCol: { flex: 1, gap: 2 },
  taskTitle: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  taskSub: { ...typography.caption, color: colors.textSecondary },
  questItem: { gap: spacing.xs, paddingTop: spacing.xs },
  questRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  questCheck: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.systemBlueBright,
    backgroundColor: colors.surfaceInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questCheckDone: {
    borderColor: colors.emerald,
    backgroundColor: colors.emeraldMuted,
  },
  questCheckMark: { fontSize: 11, fontWeight: '800', color: colors.systemBlueBright },
  questCheckMarkDone: { color: colors.emerald },
  questTitle: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  questBracketCount: {
    ...typography.caption,
    color: colors.systemBlueBright,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  questBracketDone: { color: colors.emerald },
});
