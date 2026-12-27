import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Exercise, TemplateDifficulty, TemplateEnvironment } from '@aurarank/core';
import { NumericDraftInput } from '@/src/components/NumericDraftInput';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { SystemTag } from '@/src/components/SystemBadge';
import { ExercisePickerModal } from '@/src/features/workouts/ExercisePickerModal';
import {
  createCustomWorkoutTemplate,
  fetchCustomWorkoutTemplate,
  fetchWorkoutTemplateExercises,
  updateCustomWorkoutTemplate,
} from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { confirmAction } from '@/src/utilities/confirmAction';
import { capitalizeLabel } from '@/src/utilities/format';

interface DraftExercise {
  localId: string;
  exercise: Exercise;
  targetSets: number;
  targetRepsMin: number | null;
  targetDurationSeconds: number | null;
  restSeconds: number;
}

interface CustomWorkoutScreenProps {
  /** When set, the screen edits this user's existing routine instead of creating one. */
  editTemplateId?: string | null;
}

export function CustomWorkoutScreen({ editTemplateId = null }: CustomWorkoutScreenProps) {
  const router = useRouter();
  const { profile } = useAuth();
  const { session, startTemplateWorkout, cancelWorkout } = useWorkoutSession();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [environment, setEnvironment] = useState<TemplateEnvironment>('gym');
  const [difficulty, setDifficulty] = useState<TemplateDifficulty>('beginner');
  const [items, setItems] = useState<DraftExercise[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // The route is keyed by template id, so each edit starts from a fresh mount
  const [loadingTemplate, setLoadingTemplate] = useState(Boolean(editTemplateId));
  const isEditRoute = Boolean(editTemplateId);

  useEffect(() => {
    if (!editTemplateId) return;
    let cancelled = false;
    void (async () => {
      try {
        const [tpl, rows] = await Promise.all([
          fetchCustomWorkoutTemplate(editTemplateId),
          fetchWorkoutTemplateExercises(editTemplateId),
        ]);
        if (cancelled) return;
        if (!tpl || tpl.is_official) {
          setError('This routine cannot be edited.');
          return;
        }
        setTitle(tpl.title);
        setDescription(tpl.description);
        setEnvironment(tpl.environment);
        setDifficulty(tpl.difficulty);
        setItems(
          rows.map(({ templateExercise, exercise }) => ({
            localId: templateExercise.id,
            exercise,
            targetSets: templateExercise.target_sets,
            targetRepsMin: templateExercise.target_reps_min,
            targetDurationSeconds: templateExercise.target_duration_seconds,
            restSeconds: templateExercise.rest_seconds,
          })),
        );
        setEditingId(tpl.id);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load this routine.');
        }
      } finally {
        if (!cancelled) setLoadingTemplate(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editTemplateId]);

  const handleAddExercise = (exercise: Exercise) => {
    const isTimed = exercise.category === 'cardio';
    setItems((prev) => [
      ...prev,
      {
        localId: `${Date.now()}_${prev.length}`,
        exercise,
        targetSets: 3,
        targetRepsMin: isTimed ? null : 10,
        targetDurationSeconds: isTimed ? 60 : null,
        restSeconds: 90,
      },
    ]);
  };

  const updateItem = (localId: string, patch: Partial<DraftExercise>) => {
    setItems((prev) => prev.map((it) => (it.localId === localId ? { ...it, ...patch } : it)));
  };

  const removeItem = (localId: string) => {
    setItems((prev) => prev.filter((it) => it.localId !== localId));
  };

  const saveAndOptionallyStart = async (
    startImmediately: boolean,
    replaceExistingSession: boolean,
  ) => {
    if (!profile) return;
    setError(null);

    setSaving(true);
    try {
      if (editingId) {
        await updateCustomWorkoutTemplate(editingId, {
          userId: profile.id,
          title,
          description,
          environment,
          difficulty,
          exercises: items.map((it) => ({
            exerciseId: it.exercise.id,
            targetSets: it.targetSets,
            targetRepsMin: it.targetRepsMin,
            targetDurationSeconds: it.targetDurationSeconds,
            restSeconds: it.restSeconds,
          })),
        });
        router.back();
        return;
      }

      const created = await createCustomWorkoutTemplate({
        userId: profile.id,
        title,
        description,
        environment,
        difficulty,
        exercises: items.map((it) => ({
          exerciseId: it.exercise.id,
          targetSets: it.targetSets,
          targetRepsMin: it.targetRepsMin,
          targetDurationSeconds: it.targetDurationSeconds,
          restSeconds: it.restSeconds,
        })),
      });

      if (startImmediately) {
        if (replaceExistingSession) {
          await cancelWorkout();
        }
        await startTemplateWorkout({
          templateId: created.id,
          title: created.title,
          exercises: items.map((it) => ({
            exercise: it.exercise,
            targetSets: it.targetSets,
            targetRepsMin: it.targetRepsMin,
            targetDurationSeconds: it.targetDurationSeconds,
            restSeconds: it.restSeconds,
          })),
        });
        router.replace('/workout/active');
      } else {
        router.back();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save custom workout.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = (startImmediately: boolean) => {
    if (!profile) return;
    setError(null);

    // Never fall back to creating a new routine when the edit target failed to load.
    if (isEditRoute && !editingId) {
      setError('This routine is still loading or cannot be edited.');
      return;
    }

    if (title.trim().length < 2) {
      setError('Routine title must be at least 2 characters.');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one exercise to your custom routine.');
      return;
    }

    if (startImmediately && session) {
      const hasUnsynced = Boolean(session.pendingSubmission);
      confirmAction({
        title: 'Active Workout Exists',
        message: hasUnsynced
          ? `"${session.title}" has not synced yet. Starting this new routine will discard its unsynced sets.`
          : `You already have "${session.title}" in progress. Save this routine and replace your active session?`,
        confirmLabel: 'Save & Replace',
        cancelLabel: 'Keep Current',
        destructive: true,
        onConfirm: () => saveAndOptionallyStart(true, true),
      });
      return;
    }

    void saveAndOptionallyStart(startImmediately, false);
  };

  return (
    <ScreenContainer safeTop>
      <View style={styles.header}>
        <SystemTag label="CUSTOM ROUTINE" tone="cyan" />
        <Text style={styles.title}>
          {isEditRoute ? 'Edit Custom Workout' : 'Build Custom Workout'}
        </Text>
      </View>

      {loadingTemplate ? (
        <ActivityIndicator color={colors.crimsonBright} style={styles.loader} />
      ) : null}

      <SystemCard>
        <SystemInput
          label="Routine Title"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Upper Body Power"
        />
        <SystemInput
          label="Description (Optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="Focus on compound lifts + core"
        />

        <Text style={styles.label}>Environment</Text>
        <View style={styles.chipRow}>
          {(['gym', 'home', 'any'] as TemplateEnvironment[]).map((env) => (
            <Pressable
              key={env}
              onPress={() => setEnvironment(env)}
              style={[styles.chip, environment === env && styles.chipActive]}
            >
              <Text style={[styles.chipText, environment === env && styles.chipTextActive]}>
                {capitalizeLabel(env)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Difficulty</Text>
        <View style={styles.chipRow}>
          {(['beginner', 'intermediate', 'advanced'] as TemplateDifficulty[]).map((diff) => (
            <Pressable
              key={diff}
              onPress={() => setDifficulty(diff)}
              style={[styles.chip, difficulty === diff && styles.chipActive]}
            >
              <Text style={[styles.chipText, difficulty === diff && styles.chipTextActive]}>
                {capitalizeLabel(diff)}
              </Text>
            </Pressable>
          ))}
        </View>
      </SystemCard>

      {items.map((it) => (
        <SystemCard key={it.localId}>
          <View style={styles.row}>
            <Text style={styles.itemTitle}>{it.exercise.name}</Text>
            <Pressable onPress={() => removeItem(it.localId)}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>
          <View style={styles.inputsRow}>
            <View style={styles.inputCol}>
              <Text style={styles.smallLabel}>Sets</Text>
              <NumericDraftInput
                style={styles.numInput}
                value={it.targetSets}
                min={1}
                max={20}
                fallbackValue={1}
                onCommit={(targetSets) => updateItem(it.localId, { targetSets })}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.smallLabel}>
                {it.targetDurationSeconds !== null ? 'Sec' : 'Reps'}
              </Text>
              {it.targetDurationSeconds !== null ? (
                <NumericDraftInput
                  style={styles.numInput}
                  value={it.targetDurationSeconds}
                  min={5}
                  max={7200}
                  fallbackValue={30}
                  onCommit={(targetDurationSeconds) =>
                    updateItem(it.localId, { targetDurationSeconds })
                  }
                />
              ) : (
                <NumericDraftInput
                  style={styles.numInput}
                  value={it.targetRepsMin ?? 10}
                  min={1}
                  max={500}
                  fallbackValue={10}
                  onCommit={(targetRepsMin) =>
                    updateItem(it.localId, { targetRepsMin })
                  }
                />
              )}
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.smallLabel}>Rest (s)</Text>
              <NumericDraftInput
                style={styles.numInput}
                value={it.restSeconds}
                min={10}
                max={600}
                fallbackValue={90}
                onCommit={(restSeconds) => updateItem(it.localId, { restSeconds })}
              />
            </View>
          </View>
        </SystemCard>
      ))}

      <SystemButton
        label="+ Add Exercise to Routine"
        variant="secondary"
        onPress={() => setPickerVisible(true)}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isEditRoute ? (
        <SystemButton
          label="Save Changes"
          loading={saving}
          disabled={loadingTemplate || !editingId}
          onPress={() => handleSave(false)}
        />
      ) : (
        <>
          <SystemButton
            label="Save & Start Workout"
            loading={saving}
            onPress={() => handleSave(true)}
          />
          <SystemButton
            label="Save Routine Only"
            variant="secondary"
            disabled={saving}
            onPress={() => handleSave(false)}
          />
        </>
      )}
      <SystemButton label="Back" variant="ghost" onPress={() => router.back()} />

      <ExercisePickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={handleAddExercise}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, paddingTop: spacing.md },
  title: { ...typography.h1, color: colors.textPrimary },
  label: { ...typography.label, color: colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgPrimary,
  },
  chipActive: { backgroundColor: colors.systemBlueMuted, borderColor: colors.cyan },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  chipTextActive: { color: colors.textPrimary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  remove: { ...typography.caption, color: colors.crimsonBright, fontWeight: '700' },
  inputsRow: { flexDirection: 'row', gap: spacing.sm },
  inputCol: { flex: 1, gap: 4 },
  smallLabel: { ...typography.caption, color: colors.textSecondary },
  numInput: {
    height: 40,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    color: colors.textPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  error: { ...typography.caption, color: colors.crimsonBright, textAlign: 'center' },
  loader: { marginVertical: spacing.lg },
});
