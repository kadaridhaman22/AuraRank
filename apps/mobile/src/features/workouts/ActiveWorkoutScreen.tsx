import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ALREADY_SAVED_NOTICE, canEditSession, type ActiveSetEntry } from '@aurarank/core';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { ExercisePickerModal } from '@/src/features/workouts/ExercisePickerModal';
import { PendingSyncBanner } from '@/src/features/workouts/PendingSyncBanner';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatDurationClock } from '@/src/utilities/format';

export function ActiveWorkoutScreen() {
  const router = useRouter();
  const {
    session,
    elapsedSeconds,
    restRemainingSeconds,
    pauseWorkout,
    resumeWorkout,
    addExercise,
    removeExercise,
    addSet,
    updateSet,
    removeSet,
    startRestTimer,
    adjustRestTimer,
    skipRestTimer,
    finishWorkout,
    unlockPendingSubmission,
    cancelWorkout,
    submitting,
  } = useWorkoutSession();

  const [pickerVisible, setPickerVisible] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);

  // Reset per-session UI state during render when the session changes (no effect needed)
  const activeSessionKey = session?.idempotencyKey ?? null;
  const [trackedSessionKey, setTrackedSessionKey] = useState(activeSessionKey);
  if (trackedSessionKey !== activeSessionKey) {
    setTrackedSessionKey(activeSessionKey);
    setSubmitError(null);
    setUnlockNotice(null);
    setFinishing(false);
    setPickerVisible(false);
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.emptyCenter}>
          <SystemCard>
            <Text style={styles.title}>No Active Session</Text>
            <Text style={styles.muted}>
              Start a blank workout or template from the Workout tab.
            </Text>
            <SystemButton
              label="Go to Workout Hub"
              onPress={() => router.replace('/(tabs)/workout')}
            />
          </SystemCard>
        </View>
      </SafeAreaView>
    );
  }

  // Sets and exercises are frozen while a finished workout waits to sync
  const locked = !canEditSession(session);

  const handleToggleComplete = (
    blockId: string,
    setItem: ActiveSetEntry,
    restSeconds: number,
  ) => {
    const nextCompleted = !setItem.completed;
    updateSet(blockId, setItem.id, { completed: nextCompleted });
    if (nextCompleted) {
      startRestTimer(restSeconds);
    }
  };

  const handleFinish = async () => {
    setFinishing(true);
    setSubmitError(null);
    try {
      await finishWorkout();
      router.replace('/workout/summary');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save workout. Your progress is safe locally.',
      );
    } finally {
      setFinishing(false);
    }
  };

  const handleUnlock = async () => {
    setSubmitError(null);
    setUnlockNotice(null);
    setUnlocking(true);
    try {
      const result = await unlockPendingSubmission();
      if (result.status === 'already_saved') {
        setUnlockNotice(ALREADY_SAVED_NOTICE);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to unlock this workout.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleCancel = () => {
    const hasUnsynced = Boolean(session.pendingSubmission);
    Alert.alert(
      'Cancel Workout?',
      hasUnsynced
        ? 'This workout has not synced yet. Discarding it permanently deletes its sets and no XP will be awarded.'
        : 'All sets in this active session will be discarded and no XP will be awarded.',
      [
        { text: 'Keep Training', style: 'cancel' },
        {
          text: 'Discard Workout',
          style: 'destructive',
          onPress: () => {
            void cancelWorkout().then(() => router.replace('/(tabs)/workout'));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Top Session Controls */}
      <View style={styles.topBar}>
        <View style={styles.topTitleGroup}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {session.title}
          </Text>
          <View style={styles.timerRow}>
            <Text style={styles.timerText}>{formatDurationClock(elapsedSeconds)}</Text>
            <SystemTag
              label={session.status.toUpperCase()}
              tone={session.status === 'active' ? 'emerald' : 'amber'}
            />
          </View>
        </View>

        <View style={styles.topActions}>
          <SystemButton
            label={session.status === 'active' ? 'Pause' : 'Resume'}
            variant="secondary"
            onPress={session.status === 'active' ? pauseWorkout : resumeWorkout}
            style={styles.smallBtn}
          />
          <SystemButton
            label="Finish"
            loading={finishing}
            onPress={handleFinish}
            style={styles.smallBtn}
          />
        </View>
      </View>

      {/* Rest Timer Banner */}
      {restRemainingSeconds > 0 ? (
        <View style={styles.restBar}>
          <View>
            <Text style={styles.restLabel}>REST TIMER</Text>
            <Text style={styles.restClock}>{formatDurationClock(restRemainingSeconds)}</Text>
          </View>
          <View style={styles.restControls}>
            <Pressable style={styles.restBtn} onPress={() => adjustRestTimer(-15)}>
              <Text style={styles.restBtnText}>-15s</Text>
            </Pressable>
            <Pressable style={styles.restBtn} onPress={() => adjustRestTimer(15)}>
              <Text style={styles.restBtnText}>+15s</Text>
            </Pressable>
            <Pressable style={[styles.restBtn, styles.skipBtn]} onPress={skipRestTimer}>
              <Text style={styles.restBtnText}>Skip</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.bannerWrap}>
        <PendingSyncBanner
          session={session}
          submitting={finishing || submitting}
          unlocking={unlocking}
          errorOverride={submitError}
          notice={unlockNotice}
          onRetry={() => void handleFinish()}
          onUnlock={() => void handleUnlock()}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {session.exercises.length === 0 ? (
          <SystemCard>
            <Text style={styles.title}>Empty Workout Log</Text>
            <Text style={styles.muted}>
              Tap &quot;+ Add Exercise&quot; below to add gym lifts, bodyweight movements (0 kg), or timed
              cardio sets.
            </Text>
          </SystemCard>
        ) : null}

        {session.exercises.map((block) => {
          const blockTimed =
            block.exercise.category === 'cardio' ||
            block.sets.some((s) => s.durationSeconds !== null && s.reps === null);
          const isBodyweight = block.exercise.category === 'bodyweight';

          return (
            <SystemCard key={block.id}>
              <View style={styles.blockHeader}>
                <View style={styles.blockTitleCol}>
                  <Text style={styles.blockTitle}>{block.exercise.name}</Text>
                  <Text style={styles.mutedSmall}>
                    {capitalizeLabel(block.exercise.category)} • Rest {block.restSeconds}s
                  </Text>
                </View>
                <Pressable disabled={locked} onPress={() => removeExercise(block.id)}>
                  <Text style={styles.removeLink}>Remove</Text>
                </Pressable>
              </View>

              <View style={styles.tableHeader}>
                <Text style={[styles.colHeader, styles.colSet]}>Set</Text>
                <Text style={[styles.colHeader, styles.colInput]}>
                  {blockTimed ? 'Sec' : isBodyweight ? 'Add kg' : 'kg'}
                </Text>
                <Text style={[styles.colHeader, styles.colInput]}>
                  {blockTimed ? 'Mode' : 'Reps'}
                </Text>
                <Text style={[styles.colHeader, styles.colAction]}>Done</Text>
              </View>

              {block.sets.map((setItem, index) => {
                const isTimed =
                  block.exercise.category === 'cardio' ||
                  (setItem.durationSeconds !== null && setItem.reps === null);

                return (
                <View
                  key={setItem.id}
                  style={[styles.setRow, setItem.completed && styles.setRowDone]}
                >
                  <Pressable
                    disabled={locked}
                    onPress={() =>
                      updateSet(block.id, setItem.id, { isWarmup: !setItem.isWarmup })
                    }
                    style={[styles.setBadge, setItem.isWarmup && styles.warmupBadge]}
                  >
                    <Text style={styles.setBadgeText}>
                      {setItem.isWarmup ? 'W' : index + 1}
                    </Text>
                  </Pressable>

                  {isTimed ? (
                    <TextInput
                      editable={!locked}
                      style={styles.numInput}
                      keyboardType="number-pad"
                      value={setItem.durationSeconds !== null ? String(setItem.durationSeconds) : ''}
                      onChangeText={(txt) => {
                        const val = parseInt(txt, 10);
                        updateSet(block.id, setItem.id, {
                          durationSeconds: Number.isNaN(val) ? null : Math.min(Math.max(val, 1), 14400),
                        });
                      }}
                      placeholder="45"
                      placeholderTextColor={colors.textMuted}
                    />
                  ) : (
                    <TextInput
                      editable={!locked}
                      style={styles.numInput}
                      keyboardType="decimal-pad"
                      value={String(setItem.weightKg)}
                      onChangeText={(txt) => {
                        const parsed = txt.trim() === '' ? 0 : Number(txt);
                        updateSet(block.id, setItem.id, {
                          weightKg: Number.isNaN(parsed) ? 0 : Math.min(Math.max(parsed, 0), 600),
                        });
                      }}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                    />
                  )}

                  {isTimed ? (
                    <Pressable
                      disabled={locked}
                      style={styles.timedPill}
                      onPress={() =>
                        updateSet(block.id, setItem.id, {
                          reps: setItem.reps === null ? 10 : null,
                        })
                      }
                    >
                      <Text style={styles.timedPillText}>Timed</Text>
                    </Pressable>
                  ) : (
                    <TextInput
                      editable={!locked}
                      style={styles.numInput}
                      keyboardType="number-pad"
                      value={setItem.reps !== null ? String(setItem.reps) : ''}
                      onChangeText={(txt) => {
                        const val = parseInt(txt, 10);
                        updateSet(block.id, setItem.id, {
                          reps: Number.isNaN(val) ? null : Math.min(Math.max(val, 1), 500),
                        });
                      }}
                      placeholder="10"
                      placeholderTextColor={colors.textMuted}
                    />
                  )}

                  <View style={styles.setActions}>
                    <Pressable
                      disabled={locked}
                      onPress={() => handleToggleComplete(block.id, setItem, block.restSeconds)}
                      style={[styles.checkBtn, setItem.completed && styles.checkBtnActive]}
                    >
                      <Text style={styles.checkText}>{setItem.completed ? '✓' : '○'}</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => removeSet(block.id, setItem.id)}
                      style={styles.delBtn}
                    >
                      <Text style={styles.delText}>×</Text>
                    </Pressable>
                  </View>
                </View>
                );
              })}

              <SystemButton
                label="+ Add Set"
                variant="secondary"
                disabled={locked}
                onPress={() => addSet(block.id)}
              />
            </SystemCard>
          );
        })}

        <SystemButton
          label="+ Add Exercise"
          variant="secondary"
          disabled={locked}
          onPress={() => setPickerVisible(true)}
        />
        <SystemButton label="Cancel Workout" variant="ghost" onPress={handleCancel} />
      </ScrollView>

      <ExercisePickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={(ex) => addExercise(ex)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgPrimary },
  emptyCenter: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bgSecondary,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  topTitleGroup: { flex: 1, gap: 4 },
  sessionTitle: { ...typography.h3, color: colors.textPrimary },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  timerText: { ...typography.body, color: colors.cyan, fontWeight: '700' },
  topActions: { flexDirection: 'row', gap: spacing.xs + 2 },
  smallBtn: { minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  restBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.amber,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  restLabel: { ...typography.label, color: colors.amber },
  restClock: { ...typography.h2, color: colors.textPrimary },
  restControls: { flexDirection: 'row', gap: spacing.xs + 2 },
  restBtn: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.sm,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  skipBtn: { borderColor: colors.crimson },
  restBtnText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  bannerWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  scrollContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { ...typography.h2, color: colors.textPrimary },
  muted: { ...typography.body, color: colors.textSecondary },
  mutedSmall: { ...typography.caption, color: colors.textSecondary },
  blockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  blockTitleCol: { flex: 1, gap: 2 },
  blockTitle: { ...typography.h3, color: colors.textPrimary },
  removeLink: { ...typography.caption, color: colors.crimsonBright, fontWeight: '700' },
  tableHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  colHeader: { ...typography.caption, color: colors.textMuted, fontWeight: '700' },
  colSet: { width: 34, textAlign: 'center' },
  colInput: { flex: 1, textAlign: 'center' },
  colAction: { width: 72, textAlign: 'center' },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  setRowDone: { backgroundColor: colors.emeraldMuted },
  setBadge: {
    width: 34,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warmupBadge: { borderColor: colors.amber, backgroundColor: colors.amberMuted },
  setBadgeText: { ...typography.caption, color: colors.textPrimary, fontWeight: '800' },
  numInput: {
    flex: 1,
    height: 38,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    color: colors.textPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  timedPill: {
    flex: 1,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.bgPrimary,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timedPillText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  setActions: { width: 72, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkBtn: {
    width: 38,
    height: 36,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnActive: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  checkText: { color: colors.textPrimary, fontWeight: '800', fontSize: 16 },
  delBtn: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
  delText: { color: colors.textMuted, fontSize: 20, fontWeight: '700' },
});
