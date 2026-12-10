import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Exercise, ExerciseCategory } from '@aurarank/core';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { SystemTag } from '@/src/components/SystemBadge';
import { createCustomExercise, fetchExercises } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel } from '@/src/utilities/format';

interface ExercisePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
}

const CATEGORIES: ('all' | ExerciseCategory)[] = [
  'all',
  'strength',
  'bodyweight',
  'cardio',
  'mobility',
];

export function ExercisePickerModal({
  visible,
  onClose,
  onSelect,
}: ExercisePickerModalProps) {
  const { profile } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ExerciseCategory>('all');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCat, setCustomCat] = useState<ExerciseCategory>('strength');
  const [customMuscle, setCustomMuscle] = useState('full_body');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    fetchExercises()
      .then((items) => {
        if (cancelled) return;
        setExercises(items);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load exercises.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (category !== 'all' && ex.category !== category) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primary_muscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [category, exercises, query]);

  const handleCreateCustom = async () => {
    if (!profile) return;
    if (customName.trim().length < 2) {
      setError('Exercise name must be at least 2 characters.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const created = await createCustomExercise({
        userId: profile.id,
        name: customName,
        category: customCat,
        primary_muscle: customMuscle,
        equipment: customCat === 'bodyweight' ? 'bodyweight' : 'custom',
      });
      setExercises((prev) => [created, ...prev]);
      setCustomName('');
      setShowCustomForm(false);
      onSelect(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create custom exercise.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.title}>Select Exercise</Text>
          <SystemButton label="Close" variant="ghost" onPress={onClose} />
        </View>

        <View style={styles.controls}>
          <SystemInput
            label="Search"
            value={query}
            onChangeText={setQuery}
            placeholder="Squat, push-up, plank..."
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {CATEGORIES.map((cat) => {
                const active = cat === category;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {capitalizeLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <SystemButton
            label={showCustomForm ? 'Cancel Custom Exercise' : '+ Create Custom Exercise'}
            variant="secondary"
            onPress={() => setShowCustomForm((prev) => !prev)}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <ScrollView contentContainerStyle={styles.list}>
          {showCustomForm ? (
            <SystemCard accent="cyan">
              <SystemInput
                label="Exercise Name"
                value={customName}
                onChangeText={setCustomName}
                placeholder="e.g. Bulgarian Split Squat"
              />
              <SystemInput
                label="Primary Muscle"
                value={customMuscle}
                onChangeText={setCustomMuscle}
                placeholder="e.g. legs, chest, back"
              />
              <View style={styles.chipRow}>
                {(['strength', 'bodyweight', 'cardio', 'mobility'] as ExerciseCategory[]).map(
                  (c) => (
                    <Pressable
                      key={c}
                      onPress={() => setCustomCat(c)}
                      style={[styles.chip, customCat === c && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          customCat === c && styles.chipTextActive,
                        ]}
                      >
                        {capitalizeLabel(c)}
                      </Text>
                    </Pressable>
                  ),
                )}
              </View>
              <SystemButton
                label="Save & Add Exercise"
                onPress={handleCreateCustom}
                loading={creating}
              />
            </SystemCard>
          ) : null}

          {loading ? (
            <ActivityIndicator color={colors.crimsonBright} style={styles.loader} />
          ) : filtered.length === 0 ? (
            <Text style={styles.empty}>No matching exercises found.</Text>
          ) : (
            filtered.map((ex) => (
              <Pressable
                key={ex.id}
                onPress={() => {
                  onSelect(ex);
                  onClose();
                }}
              >
                <SystemCard style={styles.exCard}>
                  <View style={styles.exRow}>
                    <View style={styles.exInfo}>
                      <Text style={styles.exName}>{ex.name}</Text>
                      <Text style={styles.exMeta}>
                        {capitalizeLabel(ex.primary_muscle)} • {capitalizeLabel(ex.equipment)}
                      </Text>
                    </View>
                    <SystemTag
                      label={capitalizeLabel(ex.category)}
                      tone={ex.category === 'cardio' ? 'amber' : 'cyan'}
                    />
                  </View>
                </SystemCard>
              </Pressable>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgPrimary },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: { ...typography.h2, color: colors.textPrimary },
  controls: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceCard,
  },
  chipActive: {
    backgroundColor: colors.crimsonMuted,
    borderColor: colors.crimsonBright,
  },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  chipTextActive: { color: colors.textPrimary },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  exCard: { padding: spacing.md },
  exRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  exInfo: { flex: 1, gap: 2 },
  exName: { ...typography.h3, color: colors.textPrimary },
  exMeta: { ...typography.caption, color: colors.textSecondary },
  loader: { marginVertical: spacing.xl },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  error: { ...typography.caption, color: colors.crimsonBright, paddingHorizontal: spacing.lg },
});
