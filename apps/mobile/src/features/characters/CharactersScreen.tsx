import * as Crypto from 'expo-crypto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  CHARACTER_CATALOG,
  checkEvolutionReadiness,
  getHeroRankLadder,
  getHeroRankSystem,
  getLevelProgressRatio,
  xpRequiredForLevel,
  type Character,
  type CharacterEvolutionStage,
  type UserCharacter,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import {
  evolveCharacter,
  fetchCharactersCatalog,
  fetchEvolutionStages,
  fetchUserCharacters,
  trainCharacterWithShards,
  updateProfileSettings,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function CharactersScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const [serverCatalog, setServerCatalog] = useState<Character[]>([]);
  const [stages, setStages] = useState<CharacterEvolutionStage[]>([]);
  const [owned, setOwned] = useState<UserCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [previewStages, setPreviewStages] = useState<Record<string, 1 | 2 | 3>>({});

  const profileId = profile?.id ?? null;
  const profileIdRef = useRef<string | null>(profileId);
  const rosterReqSeqRef = useRef(0);

  useEffect(() => {
    profileIdRef.current = profileId;
    rosterReqSeqRef.current += 1;
    setOwned([]);
    setError(null);
    setActionError(null);
    setBusyAction(null);
    setPreviewStages({});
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

  const handleTrainWithShards = async (userCharacter: UserCharacter, shards: number) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setActionError(null);
    setBusyAction(`train:${userCharacter.id}`);
    try {
      await trainCharacterWithShards(userCharacter.id, shards, Crypto.randomUUID());
      if (targetId !== profileIdRef.current) return;
      await Promise.all([refreshProfile(), reloadRoster()]);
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

  const handleEvolve = async (userCharacter: UserCharacter) => {
    const targetId = profileIdRef.current;
    if (!targetId) return;
    setActionError(null);
    setBusyAction(`evolve:${userCharacter.id}`);
    try {
      await evolveCharacter(userCharacter.id);
      if (targetId !== profileIdRef.current) return;
      await Promise.all([refreshProfile(), reloadRoster()]);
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

  if (!profile) return null;

  return (
    <ScreenContainer>
      <SystemCard accent="amber">
        <View style={styles.row}>
          <Text style={styles.title}>Companion Roster</Text>
          <SystemTag label={`${formatNumber(profile.training_shards)} Shards`} tone="amber" />
        </View>
        <Text style={styles.body}>
          Ten starter companions, each with three evolution stages and a +10% training focus
          bonus. Progress and shard costs are verified by the server.
        </Text>
        <Text style={styles.genderSummary}>5 MALE · 5 FEMALE</Text>
        <SystemButton
          label="Share Companion Story Card"
          variant="secondary"
          onPress={() => router.push('/share?mode=rank')}
        />
      </SystemCard>

      {loading ? <ActivityIndicator color={colors.crimsonBright} style={styles.loader} /> : null}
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
        <SystemCard>
          <Text style={styles.error}>{actionError}</Text>
        </SystemCard>
      ) : null}

      {CHARACTER_CATALOG.map((character) => {
        const serverCharacter = serverCatalog.find((entry) => entry.slug === character.slug);
        const userCharacter = serverCharacter
          ? owned.find((entry) => entry.character_id === serverCharacter.id)
          : undefined;
        const currentStageNumber = userCharacter?.current_stage ?? 1;
        const previewStageNumber =
          previewStages[character.slug] ??
          (currentStageNumber === 3 ? 3 : currentStageNumber === 2 ? 2 : 1);
        const serverStage = serverCharacter
          ? stages.find(
              (stage) =>
                stage.character_id === serverCharacter.id &&
                stage.stage_number === previewStageNumber,
            )
          : undefined;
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
          <SystemCard key={character.slug} accent={isActive ? 'crimson' : 'none'}>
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
                  <Text style={styles.charName}>{character.name}</Text>
                  <SystemTag
                    label={
                      !serverCharacter
                        ? 'UNAVAILABLE'
                        : isActive
                          ? 'EQUIPPED'
                          : userCharacter
                            ? `LV. ${userCharacter.char_level}`
                            : 'LOCKED'
                    }
                    tone={isActive ? 'crimson' : userCharacter ? 'emerald' : 'neutral'}
                  />
                </View>
                <Text style={styles.meta}>
                  {character.gender.toUpperCase()} · {capitalizeLabel(character.archetype)} · +
                  {character.focusBonus.charXpBonusPct}%{' '}
                  {capitalizeLabel(character.focusBonus.category)} XP
                </Text>
                <Text style={styles.inspirationLine}>
                  {getHeroRankSystem(character.slug).inspirationTag}
                </Text>
                <Text style={styles.meta}>
                  {previewStageNumber !== currentStageNumber ? 'Previewing ' : ''}
                  Stage {previewStageNumber}: {stageTitle}
                </Text>
                <Text style={styles.ladderSummary}>
                  Ranks:{' '}
                  {getHeroRankLadder(character.slug)
                    .map((r) => r.shortLabel)
                    .join(' → ')}
                </Text>
                <View style={styles.stageRow}>
                  {([1, 2, 3] as const).map((st) => {
                    const selected = previewStageNumber === st;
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
                          S{st}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.body}>{character.lore}</Text>
              </View>
            </View>

            {userCharacter ? (
              <SystemProgressBar
                label={`Level ${userCharacter.char_level} (${userCharacter.workouts_completed} workouts)`}
                valueText={`${formatNumber(userCharacter.char_xp)} / ${formatNumber(
                  xpRequiredForLevel(userCharacter.char_level),
                )} XP`}
                progress={getLevelProgressRatio(userCharacter.char_xp, userCharacter.char_level)}
              />
            ) : (
              <Text style={styles.lockedHint}>
                {serverCharacter
                  ? 'Starter companion chosen during onboarding. Unlocking additional companions after onboarding is coming in a future update.'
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
                onPress={() => void handleTrainWithShards(userCharacter, 10)}
              />
            ) : null}

            {userCharacter && nextStage && readiness ? (
              <View style={styles.evolution}>
                <Text style={styles.requirements}>
                  Next: {nextStage.title} · Level {nextStage.min_char_level} ·{' '}
                  {nextStage.min_workouts_with} workouts · {nextStage.required_shards} shards
                </Text>
                <SystemButton
                  label={`Evolve to ${nextStage.title}`}
                  variant="secondary"
                  disabled={!readiness.canEvolve || Boolean(busyAction)}
                  loading={busyAction === `evolve:${userCharacter.id}`}
                  onPress={() => void handleEvolve(userCharacter)}
                />
              </View>
            ) : userCharacter ? (
              <SystemTag label="MAX STAGE" tone="amber" />
            ) : null}
          </SystemCard>
        );
      })}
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
  title: { ...typography.h2, color: colors.textPrimary, flex: 1 },
  characterLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  characterDetails: { flex: 1, gap: spacing.xs },
  charName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  meta: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  inspirationLine: { ...typography.caption, color: colors.textMuted },
  ladderSummary: { ...typography.caption, color: colors.cyan, fontSize: 10, fontWeight: '700' },
  stageRow: { flexDirection: 'row', gap: spacing.xs },
  stageChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgPrimary,
  },
  stageChipActive: {
    backgroundColor: colors.crimsonMuted,
    borderColor: colors.crimsonBright,
  },
  stageChipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  stageChipTextActive: { color: colors.textPrimary },
  genderSummary: { ...typography.caption, color: colors.amber, fontWeight: '800' },
  body: { ...typography.body, color: colors.textSecondary },
  lockedHint: { ...typography.caption, color: colors.textMuted },
  requirements: { ...typography.caption, color: colors.textSecondary },
  evolution: { gap: spacing.xs },
  loader: { marginVertical: spacing.md },
  error: { ...typography.body, color: colors.crimsonBright },
});
