import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  getLevelProgressRatio,
  xpRequiredForLevel,
  type Character,
  type CharacterEvolutionStage,
  type UserCharacter,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import {
  fetchCharactersCatalog,
  fetchEvolutionStages,
  fetchUserCharacters,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function CharactersScreen() {
  const { profile } = useAuth();
  const [catalog, setCatalog] = useState<Character[]>([]);
  const [stages, setStages] = useState<CharacterEvolutionStage[]>([]);
  const [owned, setOwned] = useState<UserCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    Promise.all([
      fetchCharactersCatalog(),
      fetchEvolutionStages(),
      fetchUserCharacters(profile.id),
    ])
      .then(([cats, stgs, userChars]) => {
        if (!active) return;
        setCatalog(cats);
        setStages(stgs);
        setOwned(userChars);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load characters.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  if (!profile) return null;

  return (
    <ScreenContainer>
      <SystemCard accent="amber">
        <View style={styles.row}>
          <Text style={styles.title}>Companion Roster</Text>
          <SystemTag label={`${formatNumber(profile.training_shards)} Shards`} tone="amber" />
        </View>
        <Text style={styles.body}>
          Your equipped companion gains XP with every completed workout and evolves at key
          fitness milestones.
        </Text>
      </SystemCard>

      {loading ? (
        <ActivityIndicator color={colors.crimsonBright} style={styles.loader} />
      ) : error ? (
        <SystemCard>
          <Text style={styles.error}>{error}</Text>
        </SystemCard>
      ) : (
        catalog.map((char) => {
          const uc = owned.find((u) => u.character_id === char.id);
          const isActive = uc?.id === profile.active_character_id;
          const stageInfo = stages.find(
            (s) => s.character_id === char.id && s.stage_number === (uc?.current_stage ?? 1),
          );

          return (
            <SystemCard key={char.id} accent={isActive ? 'crimson' : 'none'}>
              <View style={styles.row}>
                <Text style={styles.charName}>{char.name}</Text>
                {isActive ? (
                  <SystemTag label="EQUIPPED" tone="crimson" />
                ) : uc ? (
                  <SystemTag label={`LV. ${uc.char_level}`} tone="emerald" />
                ) : (
                  <SystemTag label="LOCKED" />
                )}
              </View>
              <Text style={styles.meta}>
                {capitalizeLabel(char.archetype)} • {capitalizeLabel(char.rarity)}
                {stageInfo ? ` • Stage ${stageInfo.stage_number}: ${stageInfo.title}` : ''}
              </Text>
              <Text style={styles.body}>{char.lore}</Text>
              {uc ? (
                <SystemProgressBar
                  label={`Level ${uc.char_level} (${uc.workouts_completed} workouts)`}
                  valueText={`${formatNumber(uc.char_xp)} / ${formatNumber(
                    xpRequiredForLevel(uc.char_level),
                  )} XP`}
                  progress={getLevelProgressRatio(uc.char_xp, uc.char_level)}
                />
              ) : (
                <Text style={styles.lockedHint}>
                  Starter companion unlock rules are managed server-side. Additional unlock
                  flows will be enabled once the backend unlock RPC is added.
                </Text>
              )}
            </SystemCard>
          );
        })
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  charName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  meta: { ...typography.caption, color: colors.amber, fontWeight: '700' },
  body: { ...typography.body, color: colors.textSecondary },
  lockedHint: { ...typography.caption, color: colors.textMuted },
  loader: { marginVertical: spacing.xl },
  error: { ...typography.body, color: colors.crimsonBright },
});
