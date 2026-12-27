import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  parseWorkoutXpBreakdown,
  summarizeWorkoutSets,
  type WorkoutSession,
  type WorkoutSetRecord,
  type XpLedgerRow,
} from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import {
  fetchWorkoutById,
  fetchWorkoutSetDetails,
  fetchWorkoutXpLedger,
  type WorkoutSetDetail,
} from '@/src/services/supabase/api';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock } from '@/src/utilities/format';

interface WorkoutDetailScreenProps {
  workoutId: string;
}

interface LoadedWorkout {
  workout: WorkoutSession;
  sets: WorkoutSetDetail[];
  ledger: XpLedgerRow | null;
}

interface ExerciseGroup {
  exerciseId: string;
  name: string;
  sets: WorkoutSetRecord[];
}

function groupSetsByExercise(entries: WorkoutSetDetail[]): ExerciseGroup[] {
  const groups: ExerciseGroup[] = [];
  const byId = new Map<string, ExerciseGroup>();
  for (const entry of entries) {
    let group = byId.get(entry.exercise.id);
    if (!group) {
      group = { exerciseId: entry.exercise.id, name: entry.exercise.name, sets: [] };
      byId.set(entry.exercise.id, group);
      groups.push(group);
    }
    group.sets.push(entry.set);
  }
  return groups;
}

function describeSet(set: WorkoutSetRecord): string {
  const parts: string[] = [];
  if (set.reps != null) {
    const load = set.weight_kg != null && set.weight_kg > 0 ? `${set.weight_kg} kg` : 'bodyweight';
    parts.push(`${set.reps} reps × ${load}`);
  }
  if (set.duration_seconds != null) {
    parts.push(formatDurationClock(set.duration_seconds));
  }
  return parts.join(' · ') || '—';
}

export function WorkoutDetailScreen({ workoutId }: WorkoutDetailScreenProps) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<LoadedWorkout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [workout, sets, ledger] = await Promise.all([
          fetchWorkoutById(workoutId),
          fetchWorkoutSetDetails(workoutId),
          fetchWorkoutXpLedger(workoutId),
        ]);
        if (cancelled) return;
        if (!workout) {
          setError('This workout could not be found.');
          return;
        }
        setLoaded({ workout, sets, ledger });
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load this workout.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workoutId]);

  const summary = useMemo(
    () => (loaded ? summarizeWorkoutSets(loaded.sets.map((entry) => entry.set)) : null),
    [loaded],
  );
  const breakdown = useMemo(
    () => parseWorkoutXpBreakdown(loaded?.ledger?.metadata),
    [loaded],
  );
  const groups = useMemo(() => groupSetsByExercise(loaded?.sets ?? []), [loaded]);

  const backButton = (
    <SystemButton label="Back" variant="ghost" onPress={() => router.back()} />
  );

  if (loading) {
    return (
      <ScreenContainer safeTop>
        <ActivityIndicator color={colors.crimsonBright} style={styles.loader} />
      </ScreenContainer>
    );
  }

  if (error || !loaded || !summary) {
    return (
      <ScreenContainer safeTop>
        <SystemCard>
          <Text style={styles.error}>{error ?? 'Unable to load this workout.'}</Text>
        </SystemCard>
        {backButton}
      </ScreenContainer>
    );
  }

  const { workout, ledger } = loaded;

  return (
    <ScreenContainer safeTop>
      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="GATE RECORD"
          tone="cyan"
          rightSlot={<SystemTag label={`+${workout.xp_awarded} XP`} tone="emerald" />}
        />
        <View style={styles.row}>
          <SystemTag
            label={capitalizeLabel(workout.validation_status)}
            tone={workout.validation_status === 'valid' ? 'emerald' : 'amber'}
          />
        </View>
        <Text style={styles.title}>{workout.title}</Text>
        <Text style={styles.body}>{new Date(workout.ended_at).toLocaleString()}</Text>
      </SystemCard>

      <SystemCard>
        <Text style={styles.sectionHeading}>Time & Work</Text>
        <StatRow label="Active time" value={formatDurationClock(workout.active_seconds)} />
        <StatRow label="Paused time" value={formatDurationClock(workout.paused_seconds)} />
        <StatRow label="Total duration" value={formatDurationClock(workout.duration_seconds)} />
        <StatRow label="Working sets" value={String(summary.workingSets)} />
        <StatRow label="Warmup sets" value={String(summary.warmupSets)} />
        <StatRow label="PRs" value={String(summary.prSets)} />
        {summary.volumeKg > 0 ? (
          <StatRow label="Volume" value={`${summary.volumeKg} kg`} />
        ) : null}
        {summary.timedSeconds > 0 ? (
          <StatRow label="Timed work" value={formatDurationClock(summary.timedSeconds)} />
        ) : null}
      </SystemCard>

      <SystemCard>
        <Text style={styles.sectionHeading}>XP Breakdown</Text>
        {ledger ? (
          <>
            <StatRow label="Account XP" value={`+${ledger.account_xp_delta}`} />
            <StatRow label="Character XP" value={`+${ledger.char_xp_delta}`} />
            <StatRow label="Base XP" value={String(breakdown.base_xp)} />
            <StatRow label="Set XP" value={String(breakdown.set_xp)} />
            <StatRow label="PR XP" value={String(breakdown.pr_xp)} />
            <StatRow label="Streak multiplier" value={`×${breakdown.streak_mult}`} />
          </>
        ) : (
          <Text style={styles.body}>No XP breakdown was recorded for this workout.</Text>
        )}
      </SystemCard>

      {groups.map((group) => (
        <SystemCard key={group.exerciseId}>
          <Text style={styles.exerciseName}>{group.name}</Text>
          {group.sets.map((set) => (
            <View key={set.id} style={styles.setRow}>
              <Text style={styles.setIndex}>#{set.set_order}</Text>
              <Text style={styles.setDetail}>{describeSet(set)}</Text>
              <View style={styles.setTags}>
                {set.is_warmup ? <SystemTag label="Warmup" /> : null}
                {set.is_pr ? <SystemTag label="PR" tone="amber" /> : null}
              </View>
            </View>
          ))}
        </SystemCard>
      ))}

      {backButton}
    </ScreenContainer>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.body}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: spacing.xl },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  error: { ...typography.body, color: colors.crimsonBright },
  sectionHeading: { ...typography.label, color: colors.textSecondary },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statValue: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  exerciseName: { ...typography.h3, color: colors.textPrimary },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  setIndex: { ...typography.caption, color: colors.textSecondary, width: 32 },
  setDetail: { ...typography.body, color: colors.textPrimary, flex: 1 },
  setTags: { flexDirection: 'row', gap: spacing.xs },
});
