import * as Crypto from 'expo-crypto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  CHARACTER_CATALOG,
  checkEvolutionReadiness,
  DEFAULT_EVOLUTION_REQUIREMENTS,
  getHeroRankLadder,
  getHeroRankSystem,
  getLevelProgressRatio,
  xpRequiredForLevel,
  type Character,
  type CharacterCatalogEntry,
  type CharacterEvolutionStage,
  type UserCharacter,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import {
  AnimeEvolutionModal,
  type AnimeEvolutionVideoPayload,
} from '@/src/features/characters/AnimeEvolutionModal';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import {
  ensureStarterCharacters,
  evolveCharacter,
  fetchCharactersCatalog,
  fetchEvolutionStages,
  fetchUserCharacters,
  trainCharacterWithShards,
  updateProfileSettings,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useCelebration } from '@/src/hooks/useCelebration';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function CharactersScreen() {
  const { profile } = useAuth();
  return <CharactersScreenForProfile key={profile?.id ?? 'signed-out'} />;
}

function CharactersScreenForProfile() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const { triggerLevelUp } = useCelebration();
  const [serverCatalog, setServerCatalog] = useState<Character[]>([]);
  const [stages, setStages] = useState<CharacterEvolutionStage[]>([]);
  const [owned, setOwned] = useState<UserCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [previewStages, setPreviewStages] = useState<Record<string, 1 | 2 | 3>>({});
  const [evolutionVideo, setEvolutionVideo] = useState<AnimeEvolutionVideoPayload | null>(null);

  const profileId = profile?.id ?? null;
  const profileIdRef = useRef<string | null>(profileId);
  const rosterReqSeqRef = useRef(0);

  useEffect(() => {
    profileIdRef.current = profileId;
  }, [profileId]);

  const reloadRoster = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }
    const reqSeq = ++rosterReqSeqRef.current;
    const targetId = profileId;
    setLoading(true);
    setError(null);
    try {
      await ensureStarterCharacters().catch(() => {});
      const [characters, evolutionStages, userCharacters] = await Promise.all([
        fetchCharactersCatalog(),
        fetchEvolutionStages(),
        fetchUserCharacters(targetId),
      ]);
      if (reqSeq !== rosterReqSeqRef.current || targetId !== profileIdRef.current) return;
      setServerCatalog(characters);
      setStages(evolutionStages);
      setOwned(userCharacters);
    } catch (err) {
      if (reqSeq !== rosterReqSeqRef.current || targetId !== profileIdRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load server character progress.');
    } finally {
      if (reqSeq === rosterReqSeqRef.current && targetId === profileIdRef.current) {
        setLoading(false);
      }
    }
  }, [profileId]);

  useFocusEffect(
    useCallback(() => {
      void reloadRoster();
    }, [reloadRoster]),
  );

  const handleEquip = async (userCharacter: UserCharacter) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setActionError(null);
    setBusyAction(`equip:${userCharacter.id}`);
    try {
      await updateProfileSettings({ p_active_character_id: userCharacter.id });
      if (targetId !== profileIdRef.current) return;
      await refreshProfile();
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setActionError(err instanceof Error ? err.message : 'Unable to equip this companion.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setBusyAction(null);
      }
    }
  };

  const handleTrainWithShards = async (
    userCharacter: UserCharacter,
    characterName: string,
    shards: number,
  ) => {
    const targetId = profileIdRef.current;
    if (!targetId || !profile) return;
    const prevLevel = userCharacter.char_level;
    setActionError(null);
    setBusyAction(`train:${userCharacter.id}`);
    try {
      const res = await trainCharacterWithShards(userCharacter.id, shards, Crypto.randomUUID());
      if (targetId !== profileIdRef.current) return;
      await Promise.all([refreshProfile(), reloadRoster()]);
      if (res.char_level > prevLevel) {
        triggerLevelUp({
          kind: 'companion',
          username: profile.username,
          companionName: characterName,
          previousLevel: prevLevel,
          newLevel: res.char_level,
        });
      }
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setActionError(err instanceof Error ? err.message : 'Unable to train with shards.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setBusyAction(null);
      }
    }
  };

  const handleEvolve = async (
    userCharacter: UserCharacter,
    character: CharacterCatalogEntry,
    fromStageNumber: number,
    fromStageTitle: string,
    fromAssetKey: string,
  ) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setActionError(null);
    setBusyAction(`evolve:${userCharacter.id}`);
    try {
      const evolved = await evolveCharacter(userCharacter.id);
      if (targetId !== profileIdRef.current) return;
      await Promise.all([refreshProfile(), reloadRoster()]);
      setPreviewStages((prev) => ({
        ...prev,
        [character.slug]: evolved.new_stage >= 3 ? 3 : evolved.new_stage === 2 ? 2 : 1,
      }));
      // Immediately play the Goku-style anime evolution video!
      setEvolutionVideo({
        characterSlug: character.slug,
        characterName: character.name,
        fromStageNumber,
        fromStageTitle,
        fromAssetKey,
        toStageNumber: evolved.new_stage,
        toStageTitle: evolved.stage_title,
        toAssetKey: evolved.asset_key,
        isPreview: false,
      });
    } catch (err) {
      if (targetId === profileIdRef.current) {
        setActionError(err instanceof Error ? err.message : 'Unable to evolve this companion.');
      }
    } finally {
      if (targetId === profileIdRef.current) {
        setBusyAction(null);
      }
    }
  };

  const handlePreviewEvolutionVideo = (
    character: CharacterCatalogEntry,
    baseStageNum: 1 | 2 | 3,
  ) => {
    const fromStage = baseStageNum >= 3 ? 1 : baseStageNum;
    const toStage = fromStage === 1 ? 2 : 3;
    const fromMeta = character.stages[fromStage - 1] ?? character.stages[0];
    const toMeta = character.stages[toStage - 1] ?? character.stages[1];

    setEvolutionVideo({
      characterSlug: character.slug,
      characterName: character.name,
      fromStageNumber: fromMeta.stageNumber,
      fromStageTitle: fromMeta.title,
      fromAssetKey: fromMeta.assetKey,
      toStageNumber: toMeta.stageNumber,
      toStageTitle: toMeta.title,
      toAssetKey: toMeta.assetKey,
      isPreview: true,
    });
  };

  if (!profile) return null;

  return (
    <ScreenContainer>
      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="Companion Roster"
          tone="cyan"
          rightSlot={
            <SystemTag label={`${formatNumber(profile.training_shards)} Shards`} tone="amber" />
          }
        />
        <Text style={styles.body}>
          All 10 Stage 1 companions are unlocked from Day 1. Train in the gym to unlock Stage 2
          (Lv. {DEFAULT_EVOLUTION_REQUIREMENTS[2].minLevel} ·{' '}
          {DEFAULT_EVOLUTION_REQUIREMENTS[2].minWorkouts} workouts ·{' '}
          {DEFAULT_EVOLUTION_REQUIREMENTS[2].requiredShards} shards) and push for Elite Stage 3
          (Lv. {DEFAULT_EVOLUTION_REQUIREMENTS[3].minLevel} ·{' '}
          {DEFAULT_EVOLUTION_REQUIREMENTS[3].minWorkouts} workouts ·{' '}
          {DEFAULT_EVOLUTION_REQUIREMENTS[3].requiredShards} shards).
        </Text>
        <View style={styles.headerActions}>
          <SystemButton
            label="Share Companion Story"
            variant="secondary"
            onPress={() => router.push('/share?mode=rank')}
          />
          <SystemButton
            label="View Quests by Companion"
            variant="ghost"
            onPress={() => router.push('/(tabs)/quests')}
          />
        </View>
      </SystemCard>

      {loading ? <ActivityIndicator color={colors.systemBlueBright} style={styles.loader} /> : null}
      {error ? (
        <SystemCard>
          <Text style={styles.error}>{error}</Text>
          <Text style={styles.body}>
            The local catalogue remains visible; server-owned progress could not be loaded right
            now.
          </Text>
          <SystemButton label="Retry" variant="secondary" onPress={() => void reloadRoster()} />
        </SystemCard>
      ) : null}
      {actionError ? (
        <SystemCard accent="crimson">
          <Text style={styles.error}>{actionError}</Text>
        </SystemCard>
      ) : null}

      {CHARACTER_CATALOG.map((character) => {
        const serverCharacter = serverCatalog.find((entry) => entry.slug === character.slug);
        const userCharacter = serverCharacter
          ? owned.find((entry) => entry.character_id === serverCharacter.id)
          : undefined;
        const currentStageNumber: 1 | 2 | 3 =
          userCharacter?.current_stage === 3
            ? 3
            : userCharacter?.current_stage === 2
              ? 2
              : 1;
        const previewStageNumber = previewStages[character.slug] ?? currentStageNumber;
        const serverStage = serverCharacter
          ? stages.find(
              (stage) =>
                stage.character_id === serverCharacter.id &&
                stage.stage_number === previewStageNumber,
            )
          : undefined;
        const currentLocalStage =
          character.stages.find((stage) => stage.stageNumber === currentStageNumber) ??
          character.stages[0];
        const localStage =
          character.stages.find((stage) => stage.stageNumber === previewStageNumber) ??
          character.stages[character.stages.length - 1];
        const stageTitle = serverStage?.title ?? localStage.title;
        const assetKey = serverStage?.asset_key ?? localStage.assetKey;
        const isActive = userCharacter?.id === profile.active_character_id;
        const nextStage = serverCharacter
          ? stages.find(
              (stage) =>
                stage.character_id === serverCharacter.id &&
                stage.stage_number === currentStageNumber + 1,
            )
          : undefined;
        const readiness =
          userCharacter && nextStage
            ? checkEvolutionReadiness(userCharacter, nextStage, profile.training_shards)
            : null;

        return (
          <SystemCard key={character.slug} accent={isActive ? 'cyan' : 'none'}>
            <View style={styles.characterLayout}>
              <CharacterArtwork
                characterName={character.name}
                stageNumber={previewStageNumber}
                stageTitle={stageTitle}
                assetKey={assetKey}
                compact
              />
              <View style={styles.characterDetails}>
                <View style={styles.row}>
                  <Text style={styles.charName} numberOfLines={2}>
                    {character.name}
                  </Text>
                  <SystemTag
                    label={
                      !serverCharacter
                        ? 'Unavailable'
                        : isActive
                          ? 'Equipped'
                          : userCharacter
                            ? `Unlocked · Lv. ${userCharacter.char_level}`
                            : 'Stage 1 Unlocked'
                    }
                    tone={isActive ? 'cyan' : userCharacter ? 'emerald' : 'neutral'}
                  />
                </View>
                <Text style={styles.meta}>
                  {capitalizeLabel(character.archetype)} · +{character.focusBonus.charXpBonusPct}%{' '}
                  {capitalizeLabel(character.focusBonus.category)} XP
                </Text>
                <Text style={styles.stageLine}>
                  {previewStageNumber > currentStageNumber ? '🔒 Locked · ' : '✓ Unlocked · '}
                  Stage {previewStageNumber}: {stageTitle}
                </Text>
                <View style={styles.stageRow}>
                  {([1, 2, 3] as const).map((st) => {
                    const selected = previewStageNumber === st;
                    const stageUnlocked = st <= currentStageNumber;
                    return (
                      <Pressable
                        key={st}
                        onPress={() =>
                          setPreviewStages((prev) => ({
                            ...prev,
                            [character.slug]: st,
                          }))
                        }
                        style={[styles.stageChip, selected && styles.stageChipActive]}
                      >
                        <Text
                          style={[
                            styles.stageChipText,
                            selected && styles.stageChipTextActive,
                          ]}
                        >
                          {stageUnlocked ? `S${st} ✓` : `🔒 S${st}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.body}>{character.lore}</Text>
            <Text style={styles.ladderSummary}>
              {getHeroRankLadder(character.slug)
                .map((r) => r.shortLabel)
                .join(' → ')}
            </Text>
            <Text style={styles.inspirationLine}>
              {getHeroRankSystem(character.slug).inspirationTag}
            </Text>

            {userCharacter ? (
              <SystemProgressBar
                label={`Level ${userCharacter.char_level} • ${userCharacter.workouts_completed} workouts`}
                valueText={`${formatNumber(userCharacter.char_xp)} / ${formatNumber(
                  xpRequiredForLevel(userCharacter.char_level),
                )} XP`}
                progress={getLevelProgressRatio(userCharacter.char_xp, userCharacter.char_level)}
                fillColor={colors.systemBlueBright}
              />
            ) : (
              <Text style={styles.lockedHint}>
                {serverCharacter
                  ? 'Starter companion chosen during onboarding.'
                  : 'This companion is not active on the connected server yet.'}
              </Text>
            )}

            {userCharacter && !isActive ? (
              <SystemButton
                label="Equip Companion"
                variant="secondary"
                disabled={Boolean(busyAction)}
                loading={busyAction === `equip:${userCharacter.id}`}
                onPress={() => void handleEquip(userCharacter)}
              />
            ) : null}

            {userCharacter ? (
              <SystemButton
                label="Train (+10 Shards → +100 XP)"
                variant="secondary"
                disabled={profile.training_shards < 10 || Boolean(busyAction)}
                loading={busyAction === `train:${userCharacter.id}`}
                onPress={() => void handleTrainWithShards(userCharacter, character.name, 10)}
              />
            ) : null}

            {userCharacter && nextStage && readiness ? (
              <View style={styles.evolution}>
                <Text style={styles.requirements}>
                  {nextStage.stage_number === 2
                    ? 'Motivating Gym Goal'
                    : 'Elite Gym Mastery (Very Tough)'}{' '}
                  · {nextStage.title}: Lv. {nextStage.min_char_level} ·{' '}
                  {nextStage.min_workouts_with} workouts · {nextStage.required_shards} shards
                </Text>
                <SystemButton
                  label={`Evolve to ${nextStage.title}`}
                  disabled={!readiness.canEvolve || Boolean(busyAction)}
                  loading={busyAction === `evolve:${userCharacter.id}`}
                  onPress={() =>
                    void handleEvolve(
                      userCharacter,
                      character,
                      currentStageNumber,
                      currentLocalStage.title,
                      currentLocalStage.assetKey,
                    )
                  }
                />
              </View>
            ) : userCharacter ? (
              <SystemTag label="Max Stage Reached" tone="amber" />
            ) : (
              <Text style={styles.lockedHint}>
                Stage 2 (Lv. {DEFAULT_EVOLUTION_REQUIREMENTS[2].minLevel} ·{' '}
                {DEFAULT_EVOLUTION_REQUIREMENTS[2].minWorkouts} workouts ·{' '}
                {DEFAULT_EVOLUTION_REQUIREMENTS[2].requiredShards} shards) & Stage 3 (Lv.{' '}
                {DEFAULT_EVOLUTION_REQUIREMENTS[3].minLevel} ·{' '}
                {DEFAULT_EVOLUTION_REQUIREMENTS[3].minWorkouts} workouts ·{' '}
                {DEFAULT_EVOLUTION_REQUIREMENTS[3].requiredShards} shards) are locked until earned
                in the gym.
              </Text>
            )}

            <SystemButton
              label="Watch Goku Evolve Video"
              variant="ghost"
              onPress={() => handlePreviewEvolutionVideo(character, previewStageNumber)}
            />
          </SystemCard>
        );
      })}

      <AnimeEvolutionModal
        payload={evolutionVideo}
        onClose={() => setEvolutionVideo(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerActions: {
    gap: spacing.xs,
  },
  characterLayout: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  characterDetails: { flex: 1, gap: spacing.xs + 1 },
  charName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  meta: { ...typography.caption, color: colors.amber, fontWeight: '600' },
  stageLine: { ...typography.caption, color: colors.cyanBright, fontWeight: '600' },
  inspirationLine: { ...typography.caption, color: colors.textMuted },
  ladderSummary: { ...typography.caption, color: colors.systemBlueBright, fontWeight: '600' },
  stageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  stageChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceElevated,
  },
  stageChipActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.systemBlue,
  },
  stageChipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  stageChipTextActive: { color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  lockedHint: { ...typography.caption, color: colors.textMuted },
  requirements: { ...typography.caption, color: colors.textSecondary },
  evolution: { gap: spacing.xs },
  loader: { marginVertical: spacing.md },
  error: { ...typography.body, color: colors.crimsonBright },
});
