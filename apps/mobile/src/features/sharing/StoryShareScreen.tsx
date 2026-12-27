import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import type { ViewShotRef } from 'react-native-view-shot';
import {
  buildStoryCardModel,
  buildStoryShareCaption,
  buildStoryWorkoutSummaryFromRecords,
  CHARACTER_CATALOG,
  type SavedStrengthAssessment,
  type StarterCharacterSlug,
  type StoryCardMode,
  type StoryCardTheme,
  type StoryWorkoutSummaryInput,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { loadSavedStrengthAssessment } from '@/src/features/ranking/rankingStorage';
import { StoryCardPreview } from '@/src/features/sharing/StoryCardPreview';
import { exportStoryImageOnWeb } from '@/src/features/sharing/storyWebExport';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import {
  fetchCharactersCatalog,
  fetchRecentWorkouts,
  fetchUserCharacters,
  fetchWorkoutSetDetails,
} from '@/src/services/supabase/api';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

const THEMES: { key: StoryCardTheme; label: string }[] = [
  { key: 'cobalt', label: 'Apple Cobalt' },
  { key: 'crimson', label: 'Crimson Pulse' },
  { key: 'gold', label: 'Super Gold' },
];

export function StoryShareScreen() {
  const { profile } = useAuth();
  return <StoryShareForProfile key={profile?.id ?? 'signed-out'} />;
}

function StoryShareForProfile() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { profile } = useAuth();
  const { lastCompletion } = useWorkoutSession();

  const cardRef = useRef<ViewShotRef>(null);
  const [mode, setMode] = useState<StoryCardMode>(
    params.mode === 'workout' ? 'workout' : 'rank',
  );
  const [theme, setTheme] = useState<StoryCardTheme>('cobalt');
  const [hideExactBodyweight, setHideExactBodyweight] = useState(false);
  const [heroSlug, setHeroSlug] = useState<StarterCharacterSlug>('kairo-vanguard');
  const [stageNumber, setStageNumber] = useState<1 | 2 | 3>(1);

  const [assessment, setAssessment] = useState<SavedStrengthAssessment | null>(null);
  const [recentWorkoutSummary, setRecentWorkoutSummary] =
    useState<StoryWorkoutSummaryInput | null>(null);
  const [sharing, setSharing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const profileId = profile?.id ?? null;
  const profileIdRef = useRef<string | null>(profileId);
  useEffect(() => {
    profileIdRef.current = profileId;
  }, [profileId]);

  const loadShareContext = useCallback(async () => {
    if (!profile) return;
    const targetId = profile.id;

    const [saved, characters, owned, recentWorkouts] = await Promise.all([
      loadSavedStrengthAssessment(profile).catch(() => null),
      fetchCharactersCatalog().catch(() => []),
      fetchUserCharacters(targetId).catch(() => []),
      fetchRecentWorkouts(targetId, 1).catch(() => []),
    ]);

    if (targetId !== profileIdRef.current) return;
    setAssessment(saved);

    const activeUc = owned.find((c) => c.id === profile.active_character_id);
    const activeCat = activeUc
      ? characters.find((c) => c.id === activeUc.character_id)
      : undefined;
    if (activeCat) {
      const matched = CHARACTER_CATALOG.find((c) => c.slug === activeCat.slug);
      if (matched) setHeroSlug(matched.slug);
    } else if (saved?.input.activeCharacterSlug) {
      setHeroSlug(saved.input.activeCharacterSlug);
    }

    if (activeUc?.current_stage === 3 || activeUc?.current_stage === 2) {
      setStageNumber(activeUc.current_stage);
    } else if (saved?.result.activeHeroComparison?.matchedStage) {
      setStageNumber(saved.result.activeHeroComparison.matchedStage);
    }

    if (recentWorkouts.length > 0) {
      const w = recentWorkouts[0]!;
      const setDetails = await fetchWorkoutSetDetails(w.id).catch(() => []);
      if (targetId !== profileIdRef.current) return;
      setRecentWorkoutSummary(
        buildStoryWorkoutSummaryFromRecords({
          workout: w,
          sets: setDetails.map((entry) => entry.set),
          accountLevel: profile.account_level,
          rankTier: profile.rank_tier,
          streakWeeks: profile.current_streak_weeks,
        }),
      );
    }
  }, [profile]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return loadShareContext();
    });
    return () => {
      active = false;
    };
  }, [loadShareContext]);

  const effectiveWorkout = useMemo<StoryWorkoutSummaryInput | null>(() => {
    if (lastCompletion) {
      return {
        title: lastCompletion.title,
        durationSeconds: lastCompletion.durationSeconds,
        exerciseCount: lastCompletion.exerciseCount,
        completedSets: lastCompletion.completedSets,
        workingSets: lastCompletion.workingSets,
        totalVolumeKg: lastCompletion.totalVolumeKg,
        xpAwarded: lastCompletion.response.xp_awarded,
        accountLevel: lastCompletion.response.account_level,
        rankTier: lastCompletion.response.rank_tier,
        streakWeeks: lastCompletion.response.streak_weeks,
        prsHit: lastCompletion.response.prs_hit ?? 0,
      };
    }
    return recentWorkoutSummary;
  }, [lastCompletion, recentWorkoutSummary]);

  const cardModel = useMemo(() => {
    return buildStoryCardModel({
      mode: mode === 'workout' && effectiveWorkout ? 'workout' : 'rank',
      theme,
      username: profile?.username ?? 'hunter',
      accountLevel: profile?.account_level ?? 1,
      accountRankTier: profile?.rank_tier ?? 'E',
      streakWeeks: profile?.current_streak_weeks ?? 0,
      heroSlug,
      heroStageNumber: stageNumber,
      bodyweightKg: profile?.bodyweight_kg,
      hideExactBodyweight,
      assessment,
      workout: effectiveWorkout,
    });
  }, [
    assessment,
    effectiveWorkout,
    heroSlug,
    hideExactBodyweight,
    mode,
    profile,
    stageNumber,
    theme,
  ]);

  if (!profile) return null;

  const caption = buildStoryShareCaption(cardModel);

  const handleShareImage = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSharing(true);

    try {
      if (Platform.OS === 'web') {
        const result = await exportStoryImageOnWeb(cardModel, caption);
        setStatusMessage(
          result === 'shared_file'
            ? '9:16 Story PNG image shared!'
            : 'Saved 9:16 PNG image (aurarank-story.png) — open Instagram and add it to your Story.',
        );
        return;
      }

      // Wait one paint frame to ensure ViewShot layout & images are settled
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      const viewShot = cardRef.current;
      if (!viewShot || typeof viewShot.capture !== 'function') {
        throw new Error('Story card preview is still loading. Please try again.');
      }

      const uri = await viewShot.capture();
      if (!uri) {
        throw new Error('Could not render Story PNG image.');
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: 'Add to Instagram Story',
        });
        setStatusMessage('Story PNG ready — select Instagram Stories or Save Image.');
        return;
      }

      await Share.share({ url: uri, title: 'AuraRank 9:16 Story' });
      setStatusMessage('Story image shared!');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to export Story PNG image right now. Please try again.',
      );
    } finally {
      setSharing(false);
    }
  };

  const handleShareCaption = async () => {
    setErrorMessage(null);
    try {
      await Share.share({ message: caption });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to share caption.');
    }
  };

  return (
    <ScreenContainer safeTop>
      <View style={styles.topHeader}>
        <SystemButton
          label="← Back"
          variant="ghost"
          onPress={() => router.back()}
          style={styles.backBtn}
        />
        <SystemTag label="9:16 Story Card" tone="amber" />
      </View>

      <Text style={styles.title}>Instagram Story Studio</Text>
      <Text style={styles.subtitle}>
        Exports a crisp 9:16 PNG poster image for Instagram Stories—never plain text.
      </Text>

      <StoryCardPreview ref={cardRef} card={cardModel} />

      <SystemButton
        label="Add to Instagram Story (PNG Image)"
        onPress={handleShareImage}
        loading={sharing}
      />
      <SystemButton
        label="Share Text Caption Only"
        variant="ghost"
        onPress={handleShareCaption}
      />

      {statusMessage ? <Text style={styles.notice}>{statusMessage}</Text> : null}
      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}

      <SystemCard>
        <Text style={styles.sectionLabel}>Card Mode</Text>
        <View style={styles.chipRow}>
          <Pressable
            onPress={() => setMode('rank')}
            style={[styles.chip, mode === 'rank' && styles.chipActive]}
          >
            <Text style={[styles.chipText, mode === 'rank' && styles.chipTextActive]}>
              Rank & PR Card
            </Text>
          </Pressable>
          <Pressable
            disabled={!effectiveWorkout}
            onPress={() => setMode('workout')}
            style={[
              styles.chip,
              mode === 'workout' && styles.chipActive,
              !effectiveWorkout && styles.chipDisabled,
            ]}
          >
            <Text style={[styles.chipText, mode === 'workout' && styles.chipTextActive]}>
              {effectiveWorkout ? 'Latest Workout Card' : 'No Workout Yet'}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>Card Theme</Text>
        <View style={styles.chipRow}>
          {THEMES.map((t) => {
            const active = theme === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTheme(t.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Featured Companion</Text>
        <View style={styles.chipRow}>
          {CHARACTER_CATALOG.map((hero) => {
            const active = heroSlug === hero.slug;
            return (
              <Pressable
                key={hero.slug}
                onPress={() => setHeroSlug(hero.slug)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {hero.name.split(',')[0]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Companion Stage Shown</Text>
        <View style={styles.chipRow}>
          {([1, 2, 3] as const).map((st) => {
            const active = stageNumber === st;
            return (
              <Pressable
                key={st}
                onPress={() => setStageNumber(st)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  Stage {st}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Privacy</Text>
        <Pressable
          onPress={() => setHideExactBodyweight((prev) => !prev)}
          style={[styles.chip, hideExactBodyweight && styles.chipActive]}
        >
          <Text style={[styles.chipText, hideExactBodyweight && styles.chipTextActive]}>
            {hideExactBodyweight
              ? 'Weight Class Only (Exact kg Hidden)'
              : 'Showing Exact kg + Weight Class'}
          </Text>
        </Pressable>
      </SystemCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: { paddingHorizontal: 0, minHeight: 36 },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  sectionLabel: { ...typography.label, color: colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.systemBlue,
  },
  chipDisabled: { opacity: 0.45 },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: colors.textPrimary },
  notice: { ...typography.caption, color: colors.emerald, textAlign: 'center', lineHeight: 18 },
  error: { ...typography.caption, color: colors.crimsonBright, textAlign: 'center' },
});
