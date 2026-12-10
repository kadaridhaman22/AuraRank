import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ALREADY_SAVED_NOTICE, type WorkoutSession, type WorkoutTemplate } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { PendingSyncBanner } from '@/src/features/workouts/PendingSyncBanner';
import {
  deleteCustomWorkoutTemplate,
  fetchRecentWorkouts,
  fetchWorkoutTemplateExercises,
  fetchWorkoutTemplates,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock } from '@/src/utilities/format';

type TemplateFilter = 'all' | 'gym' | 'home' | 'custom';

export function WorkoutHubScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const {
    session,
    elapsedSeconds,
    startBlankWorkout,
    startTemplateWorkout,
    cancelWorkout,
    finishWorkout,
    unlockPendingSubmission,
    submitting,
  } = useWorkoutSession();

  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [history, setHistory] = useState<WorkoutSession[]>([]);
  const [filter, setFilter] = useState<TemplateFilter>('all');
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const loadSeqRef = React.useRef(0);
  const profileId = profile?.id ?? null;
  const profileIdRef = React.useRef<string | null>(profileId);

  // Clear profile-scoped state during render when the profile changes (no effect needed)
  const [trackedProfileId, setTrackedProfileId] = useState(profileId);
  if (trackedProfileId !== profileId) {
    setTrackedProfileId(profileId);
    setTemplates([]);
    setHistory([]);
    setError(null);
    setActionError(null);
    setRetryError(null);
    setUnlockNotice(null);
    setUnlocking(false);
    setStartingId(null);
    setDeletingId(null);
  }

  React.useEffect(() => {
    profileIdRef.current = profileId;
    loadSeqRef.current += 1;
  }, [profileId]);

  const loadData = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }
    const targetId = profileId;
    const reqSeq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const [tpls, recent] = await Promise.all([
        fetchWorkoutTemplates(),
        fetchRecentWorkouts(targetId, 5),
      ]);
      if (reqSeq !== loadSeqRef.current || targetId !== profileIdRef.current) return;
      setTemplates(tpls);
      setHistory(recent);
    } catch (err) {
      if (reqSeq !== loadSeqRef.current || targetId !== profileIdRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load workouts.');
    } finally {
      if (reqSeq === loadSeqRef.current && targetId === profileIdRef.current) {
        setLoading(false);
      }
    }
  }, [profileId]);

  // useFocusEffect loads on mount, on focus, and whenever loadData changes (profile switch)
  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (filter === 'gym') return t.is_official && (t.environment === 'gym' || t.environment === 'any');
      if (filter === 'home') return t.is_official && (t.environment === 'home' || t.environment === 'any');
      if (filter === 'custom') return !t.is_official;
      return true;
    });
  }, [filter, templates]);

  const confirmAndRun = (action: () => Promise<void>) => {
    if (!session) {
      void action();
      return;
    }
    const hasUnsynced = Boolean(session.pendingSubmission);
    Alert.alert(
      'Active Workout Exists',
      hasUnsynced
        ? `"${session.title}" has not synced yet. Replacing it will permanently discard its sets.`
        : `You already have "${session.title}" in progress. Replace it with a new session?`,
      [
        { text: 'Keep Current', style: 'cancel' },
        {
          text: 'Replace',
          style: 'destructive',
          onPress: () => {
            void cancelWorkout().then(action);
          },
        },
      ],
    );
  };

  const handleStartBlank = () => {
    confirmAndRun(async () => {
      await startBlankWorkout('Blank Workout');
      router.push('/workout/active');
    });
  };

  const handleStartTemplate = (tpl: WorkoutTemplate) => {
    confirmAndRun(async () => {
      setStartingId(tpl.id);
      setError(null);
      try {
        const items = await fetchWorkoutTemplateExercises(tpl.id);
        await startTemplateWorkout({
          templateId: tpl.id,
          title: tpl.title,
          exercises: items.map((item) => ({
            exercise: item.exercise,
            targetSets: item.templateExercise.target_sets,
            targetRepsMin: item.templateExercise.target_reps_min,
            targetDurationSeconds: item.templateExercise.target_duration_seconds,
            restSeconds: item.templateExercise.rest_seconds,
          })),
        });
        router.push('/workout/active');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load template exercises.');
      } finally {
        setStartingId(null);
      }
    });
  };

  const handleRetrySync = async () => {
    setRetryError(null);
    try {
      await finishWorkout();
      router.replace('/workout/summary');
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Sync failed. Your sets are still saved.');
    }
  };

  const handleUnlockAndEdit = async () => {
    setRetryError(null);
    setUnlockNotice(null);
    setUnlocking(true);
    try {
      const result = await unlockPendingSubmission();
      if (result.status === 'already_saved') {
        setUnlockNotice(ALREADY_SAVED_NOTICE);
        return;
      }
      router.push('/workout/active');
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Unable to unlock this workout.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleEditTemplate = (tpl: WorkoutTemplate) => {
    router.push({ pathname: '/workout/custom', params: { templateId: tpl.id } });
  };

  const handleDeleteTemplate = async (tpl: WorkoutTemplate) => {
    setActionError(null);
    setDeletingId(tpl.id);
    try {
      await deleteCustomWorkoutTemplate(tpl.id);
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete routine.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDeleteTemplate = (tpl: WorkoutTemplate) => {
    Alert.alert(
      'Delete Routine?',
      `"${tpl.title}" will be removed. Your past workouts stay in history.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void handleDeleteTemplate(tpl);
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer>
      <PendingSyncBanner
        session={session}
        submitting={submitting}
        unlocking={unlocking}
        errorOverride={retryError}
        notice={unlockNotice}
        onRetry={() => void handleRetrySync()}
        onUnlock={() => void handleUnlockAndEdit()}
      />

      {session ? (
        <SystemCard accent="amber">
          <View style={styles.row}>
            <SystemTag label={`SESSION ${session.status.toUpperCase()}`} tone="amber" />
            <Text style={styles.clock}>{formatDurationClock(elapsedSeconds)}</Text>
          </View>
          <Text style={styles.tplTitle}>{session.title}</Text>
          <Text style={styles.body}>
            Unfinished session preserved on-device. Resume anytime without losing sets.
          </Text>
          <SystemButton
            label="Resume Workout"
            onPress={() => router.push('/workout/active')}
          />
        </SystemCard>
      ) : null}

      <SystemCard accent="crimson">
        <SystemTag label="WORKOUT ENGINE" tone="crimson" />
        <Text style={styles.title}>Start Training</Text>
        <Text style={styles.body}>
          Launch a beginner Gym or Home program, build a reusable custom routine, or start
          from a blank log.
        </Text>
        <View style={styles.ctaRow}>
          <View style={styles.ctaCol}>
            <SystemButton label="Blank Workout" onPress={handleStartBlank} />
          </View>
          <View style={styles.ctaCol}>
            <SystemButton
              label="Custom Routine"
              variant="secondary"
              onPress={() => router.push('/workout/custom')}
            />
          </View>
        </View>
      </SystemCard>

      <View style={styles.filterRow}>
        {(['all', 'gym', 'home', 'custom'] as TemplateFilter[]).map((key) => {
          const active = filter === key;
          const label =
            key === 'all'
              ? 'All'
              : key === 'gym'
                ? 'Gym Plans'
                : key === 'home'
                  ? 'Home Plans'
                  : 'My Custom';
          return (
            <Pressable
              key={key}
              onPress={() => setFilter(key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {actionError ? (
        <SystemCard>
          <Text style={styles.error}>{actionError}</Text>
        </SystemCard>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.crimsonBright} style={styles.loader} />
      ) : error ? (
        <SystemCard>
          <Text style={styles.error}>{error}</Text>
        </SystemCard>
      ) : filteredTemplates.length === 0 ? (
        <SystemCard>
          <Text style={styles.body}>
            No templates in this category yet. Create a custom routine or start blank!
          </Text>
        </SystemCard>
      ) : (
        filteredTemplates.map((tpl) => {
          const inActiveSession = session?.templateId === tpl.id;
          return (
            <SystemCard key={tpl.id}>
              <View style={styles.row}>
                <Text style={styles.tplTitle}>{tpl.title}</Text>
                <SystemTag
                  label={capitalizeLabel(tpl.environment)}
                  tone={tpl.environment === 'gym' ? 'cyan' : 'emerald'}
                />
              </View>
              {tpl.description ? <Text style={styles.body}>{tpl.description}</Text> : null}
              <View style={styles.metaRow}>
                <SystemTag label={capitalizeLabel(tpl.difficulty)} />
                <SystemTag
                  label={tpl.is_official ? 'Official' : 'Custom'}
                  tone={tpl.is_official ? 'amber' : 'neutral'}
                />
              </View>
              <SystemButton
                label="Start Session"
                variant="secondary"
                loading={startingId === tpl.id}
                onPress={() => handleStartTemplate(tpl)}
              />
              {!tpl.is_official ? (
                <>
                  <View style={styles.ownerRow}>
                    <View style={styles.ctaCol}>
                      <SystemButton
                        label="Edit Routine"
                        variant="ghost"
                        onPress={() => handleEditTemplate(tpl)}
                      />
                    </View>
                    <View style={styles.ctaCol}>
                      <SystemButton
                        label="Delete"
                        variant="ghost"
                        loading={deletingId === tpl.id}
                        disabled={inActiveSession}
                        onPress={() => confirmDeleteTemplate(tpl)}
                      />
                    </View>
                  </View>
                  {inActiveSession ? (
                    <Text style={styles.meta}>
                      Finish or cancel the active session to delete this routine.
                    </Text>
                  ) : null}
                </>
              ) : null}
            </SystemCard>
          );
        })
      )}

      {history.length > 0 ? (
        <View style={styles.historySection}>
          <Text style={styles.sectionHeading}>Recent Sessions</Text>
          {history.map((w) => (
            <Pressable
              key={w.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}
            >
              <SystemCard>
                <View style={styles.row}>
                  <Text style={styles.tplTitle}>{w.title}</Text>
                  <SystemTag
                    label={`+${w.xp_awarded} XP`}
                    tone={w.xp_awarded > 0 ? 'emerald' : 'neutral'}
                  />
                </View>
                <Text style={styles.meta}>
                  {formatDurationClock(w.active_seconds)} active • {formatDurationClock(w.duration_seconds)} total •{' '}
                  {new Date(w.ended_at).toLocaleDateString()} •{' '}
                  {capitalizeLabel(w.validation_status)}
                </Text>
                <Text style={styles.viewLink}>View details ›</Text>
              </SystemCard>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h2, color: colors.textPrimary },
  tplTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  body: { ...typography.body, color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textSecondary },
  viewLink: { ...typography.caption, color: colors.cyan, fontWeight: '700' },
  clock: { ...typography.h3, color: colors.amber },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  metaRow: { flexDirection: 'row', gap: spacing.sm },
  ctaRow: { flexDirection: 'row', gap: spacing.sm },
  ctaCol: { flex: 1 },
  ownerRow: { flexDirection: 'row', gap: spacing.sm },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceCard,
  },
  filterChipActive: {
    backgroundColor: colors.crimsonMuted,
    borderColor: colors.crimsonBright,
  },
  filterText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  filterTextActive: { color: colors.textPrimary },
  historySection: { gap: spacing.md, paddingTop: spacing.sm },
  sectionHeading: { ...typography.label, color: colors.textSecondary },
  loader: { marginVertical: spacing.xl },
  error: { ...typography.body, color: colors.crimsonBright },
});
