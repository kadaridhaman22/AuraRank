import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  CHARACTER_CATALOG,
  splitQuestsByCharacter,
  type Achievement,
  type Character,
  type CharacterEvolutionStage,
  type StarterCharacterSlug,
  type UserAchievement,
  type UserCharacter,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import {
  claimAchievement,
  claimQuest,
  ensureStarterCharacters,
  fetchAchievementsCatalog,
  fetchCharactersCatalog,
  fetchEvolutionStages,
  fetchUserAchievements,
  fetchUserCharacters,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function QuestsScreen() {
  const { profile } = useAuth();
  return <QuestsForProfile key={profile?.id ?? 'signed-out'} />;
}

function QuestsForProfile() {
  const { profile, activeQuests, refreshProfile } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlocked, setUnlocked] = useState<UserAchievement[]>([]);
  const [serverCatalog, setServerCatalog] = useState<Character[]>([]);
  const [stages, setStages] = useState<CharacterEvolutionStage[]>([]);
  const [ownedChars, setOwnedChars] = useState<UserCharacter[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<StarterCharacterSlug>('kairo-vanguard');
  const [hasInitializedSelection, setHasInitializedSelection] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const profileId = profile?.id ?? null;
  const activeCharacterId = profile?.active_character_id ?? null;
  const profileIdRef = useRef<string | null>(profileId);

  useEffect(() => {
    profileIdRef.current = profileId;
  }, [profileId]);

  const loadQuestContext = useCallback(async () => {
    if (!profileId) return;
    const targetId = profileId;

    try {
      await ensureStarterCharacters().catch(() => {});
      const [achCatalog, userAch, chars, evoStages, owned] = await Promise.all([
        fetchAchievementsCatalog().catch(() => []),
        fetchUserAchievements(targetId).catch(() => []),
        fetchCharactersCatalog().catch(() => []),
        fetchEvolutionStages().catch(() => []),
        fetchUserCharacters(targetId).catch(() => []),
      ]);
      if (targetId !== profileIdRef.current) return;
      setAchievements(achCatalog);
      setUnlocked(userAch);
      setServerCatalog(chars);
      setStages(evoStages);
      setOwnedChars(owned);

      if (!hasInitializedSelection && activeCharacterId) {
        const activeUc = owned.find((u) => u.id === activeCharacterId);
        const activeCat = activeUc ? chars.find((c) => c.id === activeUc.character_id) : undefined;
        const matched = activeCat
          ? CHARACTER_CATALOG.find((c) => c.slug === activeCat.slug)
          : undefined;
        if (matched) {
          setSelectedSlug(matched.slug);
          setHasInitializedSelection(true);
        }
      }
    } catch {
      // Non-fatal in view
    }
  }, [activeCharacterId, hasInitializedSelection, profileId]);

  useFocusEffect(
    useCallback(() => {
      void loadQuestContext();
    }, [loadQuestContext]),
  );

  const handleClaimQuest = async (userQuestId: string) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setBusyId(userQuestId);
    setError(null);
    try {
      await claimQuest(userQuestId);
      if (targetId !== profileIdRef.current) return;
      await refreshProfile();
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

  const selectedCatalog = useMemo(
    () => CHARACTER_CATALOG.find((c) => c.slug === selectedSlug) ?? CHARACTER_CATALOG[0]!,
    [selectedSlug],
  );
  const selectedServerChar = useMemo(
    () => serverCatalog.find((c) => c.slug === selectedSlug),
    [selectedSlug, serverCatalog],
  );
  const selectedUserChar = useMemo(
    () =>
      selectedServerChar
        ? ownedChars.find((u) => u.character_id === selectedServerChar.id) ?? null
        : null,
    [ownedChars, selectedServerChar],
  );
  const nextStage = useMemo(() => {
    if (!selectedServerChar || !selectedUserChar) return null;
    return (
      stages.find(
        (s) =>
          s.character_id === selectedServerChar.id &&
          s.stage_number === selectedUserChar.current_stage + 1,
      ) ?? null
    );
  }, [selectedServerChar, selectedUserChar, stages]);

  const activeCompanionSlug = useMemo(() => {
    if (!activeCharacterId) return null;
    const activeUc = ownedChars.find((u) => u.id === activeCharacterId);
    const activeCat = activeUc
      ? serverCatalog.find((c) => c.id === activeUc.character_id)
      : undefined;
    return (activeCat?.slug as StarterCharacterSlug | undefined) ?? null;
  }, [activeCharacterId, ownedChars, serverCatalog]);

  const split = useMemo(
    () =>
      splitQuestsByCharacter({
        characterSlug: selectedSlug,
        activeQuests,
        userCharacter: selectedUserChar,
        nextStage,
        availableShards: profile?.training_shards ?? 0,
      }),
    [activeQuests, nextStage, profile?.training_shards, selectedSlug, selectedUserChar],
  );

  const completedQuestsCount = activeQuests.filter((q) => Boolean(q.completed_at)).length;
  const stageNum =
    selectedUserChar?.current_stage === 3 ? 3 : selectedUserChar?.current_stage === 2 ? 2 : 1;
  const stageMeta = selectedCatalog.stages[stageNum - 1] ?? selectedCatalog.stages[0];

  const renderServerQuestCard = (q: (typeof activeQuests)[number], index: number) => {
    const done = Boolean(q.completed_at);
    return (
      <SystemCard
        key={q.user_quest_id}
        accent={q.claimed_at ? 'none' : done ? 'cyan' : 'cobalt'}
        delayMs={Math.min(index * 30, 120)}
      >
        <View style={styles.row}>
          <View style={[styles.checkSquare, done && styles.checkSquareDone]}>
            <Text style={[styles.checkSymbol, done && styles.checkSymbolDone]}>
              {done ? '✓' : ''}
            </Text>
          </View>
          <Text style={styles.itemTitle}>{q.title}</Text>
          <SystemTag
            label={capitalizeLabel(q.cadence)}
            tone={q.cadence === 'daily' ? 'cyan' : 'amber'}
          />
        </View>
        <Text style={styles.body}>{q.description}</Text>
        <SystemProgressBar
          label={`Reward: +${q.reward_account_xp} XP • +${q.reward_shards} Shards`}
          valueText={`${Math.min(q.progress_value, q.target_value)} / ${q.target_value}`}
          progress={q.progress_value / Math.max(q.target_value, 1)}
          fillColor={done ? colors.emerald : colors.systemBlueBright}
        />
        {q.claimed_at ? (
          <SystemTag label="Claimed" tone="emerald" />
        ) : done ? (
          <SystemButton
            label="Claim Reward"
            loading={busyId === q.user_quest_id}
            onPress={() => handleClaimQuest(q.user_quest_id)}
          />
        ) : null}
      </SystemCard>
    );
  };

  return (
    <ScreenContainer>
      {error ? (
        <SystemCard accent="crimson">
          <Text style={styles.error}>{error}</Text>
        </SystemCard>
      ) : null}

      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="Quests & Tasks by Companion"
          tone="cyan"
          rightSlot={
            <SystemTag
              label={`${completedQuestsCount}/${activeQuests.length} Done`}
              tone={
                activeQuests.length > 0 && completedQuestsCount === activeQuests.length
                  ? 'emerald'
                  : 'cyan'
              }
            />
          }
        />
        <Text style={styles.questHeroSub}>
          Select a companion to view their dedicated training tasks, focus quests, and evolution
          milestones.
        </Text>

        {/* Character Switcher Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.charSwitcherRow}>
            {CHARACTER_CATALOG.map((char) => {
              const selected = char.slug === selectedSlug;
              const isEquipped = char.slug === activeCompanionSlug;
              return (
                <Pressable
                  key={char.slug}
                  onPress={() => setSelectedSlug(char.slug)}
                  style={[styles.charPill, selected && styles.charPillActive]}
                >
                  <Text style={[styles.charPillText, selected && styles.charPillTextActive]}>
                    {char.name.split(',')[0]}
                    {isEquipped ? ' ★' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Selected Character Discipline Banner */}
        <View style={styles.selectedHeroBox}>
          <CharacterArtwork
            characterName={selectedCatalog.name}
            stageNumber={stageNum}
            stageTitle={stageMeta.title}
            assetKey={stageMeta.assetKey}
            compact
            hideStageOverlay
          />
          <View style={styles.selectedHeroMeta}>
            <View style={styles.row}>
              <Text style={styles.selectedHeroName} numberOfLines={1}>
                {selectedCatalog.name}
              </Text>
              {selectedSlug === activeCompanionSlug ? (
                <SystemTag label="Equipped" tone="emerald" />
              ) : null}
            </View>
            <Text style={styles.disciplineTitle}>{split.profile.disciplineTitle}</Text>
            <SystemTag label={split.profile.focusLabel} tone="amber" />
            <Text style={styles.coachLine}>{split.profile.greetingLine}</Text>
          </View>
        </View>
      </SystemCard>

      {/* Character-Specific Daily Tasks */}
      <Text style={styles.sectionHeading}>
        {selectedCatalog.name.split(',')[0]} Daily Tasks
      </Text>
      {split.dailyTasks.map((task) => (
        <SystemCard key={task.id} accent="cobalt">
          <View style={styles.row}>
            <Text style={styles.itemTitle}>{task.title}</Text>
            <SystemTag label="Daily Task" tone="cyan" />
          </View>
          <Text style={styles.body}>{task.description}</Text>
          <View style={styles.taskFooter}>
            <SystemTag label={task.targetText} tone="neutral" />
            <Text style={styles.reward}>{task.bonusNote}</Text>
          </View>
        </SystemCard>
      ))}

      {/* Character-Specific Weekly Tasks */}
      <Text style={styles.sectionHeading}>
        {selectedCatalog.name.split(',')[0]} Weekly Focus
      </Text>
      {split.weeklyTasks.map((task) => (
        <SystemCard key={task.id}>
          <View style={styles.row}>
            <Text style={styles.itemTitle}>{task.title}</Text>
            <SystemTag label="Weekly Task" tone="amber" />
          </View>
          <Text style={styles.body}>{task.description}</Text>
          <View style={styles.taskFooter}>
            <SystemTag label={task.targetText} tone="neutral" />
            <Text style={styles.reward}>{task.bonusNote}</Text>
          </View>
        </SystemCard>
      ))}

      {/* Character Evolution Tasks (if owned and not max stage) */}
      {split.evolutionTasks.length > 0 && nextStage ? (
        <>
          <Text style={styles.sectionHeading}>
            Evolution Tasks → {nextStage.title}
          </Text>
          <SystemCard accent="amber">
            {split.evolutionTasks.map((evo) => (
              <SystemProgressBar
                key={evo.id}
                label={evo.label}
                valueText={`${formatNumber(Math.min(evo.current, evo.target))} / ${formatNumber(
                  evo.target,
                )}`}
                progress={evo.current / Math.max(evo.target, 1)}
                fillColor={evo.completed ? colors.emerald : colors.amber}
              />
            ))}
          </SystemCard>
        </>
      ) : null}

      {/* Character-Matched Server Quests */}
      {split.characterQuests.length > 0 ? (
        <>
          <Text style={styles.sectionHeading}>
            {capitalizeLabel(split.focusCategory)} Focus Quests (Server Rewards)
          </Text>
          {split.characterQuests.map(renderServerQuestCard)}
        </>
      ) : null}

      {/* Shared Hunter Quests */}
      <Text style={styles.sectionHeading}>Shared Hunter Quests</Text>
      {split.sharedQuests.length === 0 && split.characterQuests.length === 0 ? (
        <SystemCard>
          <Text style={styles.body}>No active quests synced yet.</Text>
        </SystemCard>
      ) : split.sharedQuests.length === 0 ? (
        <SystemCard>
          <Text style={styles.body}>All synced quests for today are listed above.</Text>
        </SystemCard>
      ) : (
        split.sharedQuests.map(renderServerQuestCard)
      )}

      {/* Achievements */}
      <Text style={styles.sectionHeading}>Achievements</Text>
      {achievements.map((ach) => {
        const ua = unlocked.find((u) => u.achievement_id === ach.id);
        return (
          <SystemCard key={ach.id} accent={ua && !ua.claimed_at ? 'amber' : 'none'}>
            <View style={styles.row}>
              <Text style={styles.itemTitle}>{ach.title}</Text>
              {ua?.claimed_at ? (
                <SystemTag label="Claimed" tone="emerald" />
              ) : ua ? (
                <SystemTag label="Unlocked" tone="amber" />
              ) : (
                <SystemTag label="Locked" />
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
  questHeroSub: {
    ...typography.body,
    color: colors.textSecondary,
  },
  charSwitcherRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingVertical: 2,
  },
  charPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  charPillActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.systemBlue,
  },
  charPillText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  charPillTextActive: {
    color: colors.textPrimary,
  },
  selectedHeroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  selectedHeroMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  selectedHeroName: {
    ...typography.h3,
    color: colors.textPrimary,
    flex: 1,
  },
  disciplineTitle: {
    ...typography.caption,
    color: colors.cyanBright,
    fontWeight: '600',
  },
  coachLine: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  sectionHeading: { ...typography.label, color: colors.textSecondary, paddingTop: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  checkSquare: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.systemBlueBright,
    backgroundColor: colors.surfaceInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSquareDone: {
    borderColor: colors.emerald,
    backgroundColor: colors.emeraldMuted,
  },
  checkSymbol: { fontSize: 12, fontWeight: '800', color: colors.systemBlueBright },
  checkSymbolDone: { color: colors.emerald },
  itemTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  body: { ...typography.body, color: colors.textSecondary },
  reward: { ...typography.caption, color: colors.amber, fontWeight: '600' },
  error: { ...typography.body, color: colors.crimsonBright },
});
