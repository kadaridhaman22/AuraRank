import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Exercise, TemplateDifficulty, TemplateEnvironment } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { SystemTag } from '@/src/components/SystemBadge';
import { ExercisePickerModal } from '@/src/features/workouts/ExercisePickerModal';
import { createCustomWorkoutTemplate } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel } from '@/src/utilities/format';

interface DraftExercise {
  localId: string;
  exercise: Exercise;
  targetSets: number;
  targetRepsMin: number | null;
  targetDurationSeconds: number | null;
  restSeconds: number;
}

export function CustomWorkoutScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { startTemplateWorkout } = useWorkoutSession();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [environment, setEnvironment] = useState<TemplateEnvironment>('gym');
  const [difficulty, setDifficulty] = useState<TemplateDifficulty>('beginner');
  const [items, setItems] = useState<DraftExercise[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSave = async (startImmediately: boolean) => {
    if (!profile) return;
    setError(null);

    if (title.trim().length < 2) {
      setError('Routine title must be at least 2 characters.');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one exercise to your custom routine.');
      return;
    }

    setSaving(true);
    try {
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

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <SystemTag label="CUSTOM ROUTINE" tone="cyan" />
        <Text style={styles.title}>Build Custom Workout</Text>
      </View>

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
              <TextInput
                style={styles.numInput}
                keyboardType="number-pad"
                value={String(it.targetSets)}
                onChangeText={(txt) => {
                  const v = parseInt(txt, 10);
                  updateItem(it.localId, {
                    targetSets: Number.isNaN(v) ? 1 : Math.min(Math.max(v, 1), 20),
                  });
                }}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.smallLabel}>
                {it.targetDurationSeconds !== null ? 'Sec' : 'Reps'}
              </Text>
              <TextInput
                style={styles.numInput}
                keyboardType="number-pad"
                value={String(it.targetDurationSeconds ?? it.targetRepsMin ?? 10)}
                onChangeText={(txt) => {
                  const v = parseInt(txt, 10);
                  if (it.targetDurationSeconds !== null) {
                    updateItem(it.localId, {
                      targetDurationSeconds: Number.isNaN(v) ? 30 : Math.min(Math.max(v, 5), 7200),
                    });
                  } else {
                    updateItem(it.localId, {
                      targetRepsMin: Number.isNaN(v) ? 10 : Math.min(Math.max(v, 1), 500),
                    });
                  }
                }}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.smallLabel}>Rest (s)</Text>
              <TextInput
                style={styles.numInput}
                keyboardType="number-pad"
                value={String(it.restSeconds)}
                onChangeText={(txt) => {
                  const v = parseInt(txt, 10);
                  updateItem(it.localId, {
                    restSeconds: Number.isNaN(v) ? 90 : Math.min(Math.max(v, 10), 600),
                  });
                }}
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
  chipActive: { backgroundColor: colors.crimsonMuted, borderColor: colors.crimsonBright },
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
});
