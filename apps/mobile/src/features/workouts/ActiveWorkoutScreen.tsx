import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ALREADY_SAVED_NOTICE,
  canEditSession,
  getSessionTotals,
  type ActiveSetEntry,
} from '@aurarank/core';
import { AuraRankBackdrop } from '@/src/components/AuraRankBackdrop';
import { NumericDraftInput } from '@/src/components/NumericDraftInput';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemProgressBar } from '@/src/components/SystemProgressBar';
import { ExercisePickerModal } from '@/src/features/workouts/ExercisePickerModal';
import { PendingSyncBanner } from '@/src/features/workouts/PendingSyncBanner';
import { useWorkoutSession } from '@/src/hooks/useWorkoutSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { confirmAction } from '@/src/utilities/confirmAction';
import { capitalizeLabel, formatDurationClock, formatNumber } from '@/src/utilities/format';

export function ActiveWorkoutScreen() {
  const router = useRouter();
  const {
    session,
    elapsedSeconds,
    restRemainingSeconds,
    restTotalSeconds,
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
  const [setTimer, setSetTimer] = useState<{
    blockId: string;
    setId: string;
    remaining: number;
    running: boolean;
    restSeconds: number;
  } | null>(null);

  // Reset per-session UI state during render when the session changes (no effect needed)
  const activeSessionKey = session?.idempotencyKey ?? null;
  const [trackedSessionKey, setTrackedSessionKey] = useState(activeSessionKey);
  if (trackedSessionKey !== activeSessionKey) {
    setTrackedSessionKey(activeSessionKey);
    setSubmitError(null);
    setUnlockNotice(null);
    setFinishing(false);
    setPickerVisible(false);
    setSetTimer(null);
  }

  const setTimerRunning = Boolean(setTimer?.running);
  useEffect(() => {
    if (!setTimerRunning) return;
    const interval = setInterval(() => {
      setSetTimer((prev) => {
        if (!prev || !prev.running) return prev;
        if (prev.remaining <= 1) {
          return { ...prev, remaining: 0, running: false };
        }
        return { ...prev, remaining: prev.remaining - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [setTimerRunning]);

  useEffect(() => {
    if (!setTimer || setTimer.running || setTimer.remaining !== 0) return;
    updateSet(setTimer.blockId, setTimer.setId, { completed: true });
    startRestTimer(setTimer.restSeconds);
    const clearId = setTimeout(() => setSetTimer(null), 0);
    return () => clearTimeout(clearId);
  }, [setTimer, startRestTimer, updateSet]);

  if (!session) {
    if (finishing || submitting) {
      return (
        <SafeAreaView style={styles.root}>
          <AuraRankBackdrop variant="app" />
          <View style={styles.emptyCenter}>
            <SystemCard accent="cyan" style={styles.emptyCard}>
              <Text style={styles.title}>Finalizing Session</Text>
              <Text style={styles.muted}>Syncing your completed workout and progression...</Text>
            </SystemCard>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.root}>
        <AuraRankBackdrop variant="app" />
        <View style={styles.emptyCenter}>
          <SystemCard style={styles.emptyCard}>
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
  const totals = getSessionTotals(session);
  const restProgress =
    restRemainingSeconds > 0
      ? restRemainingSeconds / Math.max(restTotalSeconds, restRemainingSeconds, 1)
      : 0;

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
    confirmAction({
      title: 'Cancel Workout?',
      message: hasUnsynced
        ? 'This workout has not synced yet. Discarding it permanently deletes its sets and no XP will be awarded.'
        : 'All sets in this active session will be discarded and no XP will be awarded.',
      confirmLabel: 'Discard Workout',
      cancelLabel: 'Keep Training',
      destructive: true,
      onConfirm: async () => {
        await cancelWorkout();
        router.replace('/(tabs)/workout');
      },
    });
  };

  return (
    <SafeAreaView style={styles.root}>
      <AuraRankBackdrop variant="app" />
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

      {/* Live Session HUD Strip */}
      <View style={styles.hudStrip}>
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>{session.exercises.length}</Text>
          <Text style={styles.hudLbl}>Exercises</Text>
        </View>
        <View style={styles.hudDivider} />
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>{totals.completedSets}</Text>
          <Text style={styles.hudLbl}>Sets Done</Text>
        </View>
        <View style={styles.hudDivider} />
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>{formatNumber(totals.totalVolumeKg)} kg</Text>
          <Text style={styles.hudLbl}>Volume</Text>
        </View>
      </View>

      {/* Rest Timer Banner */}
      {restRemainingSeconds > 0 ? (
        <View style={styles.restBar}>
          <View style={styles.restTopRow}>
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
          <SystemProgressBar progress={restProgress} fillColor={colors.amber} />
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
        showsVerticalScrollIndicator={false}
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
                  {blockTimed ? 'Set Timer' : 'Reps'}
                </Text>
                <Text style={[styles.colHeader, styles.colAction]}>Done</Text>
              </View>

              {block.sets.map((setItem, index) => {
                const isTimed =
                  block.exercise.category === 'cardio' ||
                  (setItem.durationSeconds !== null && setItem.reps === null);
                const isActiveSetTimer =
                  setTimer?.blockId === block.id && setTimer?.setId === setItem.id;
                const displaySec = isActiveSetTimer
                  ? setTimer.remaining
                  : (setItem.durationSeconds ?? 45);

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
                    <NumericDraftInput
                      editable={!locked && !(isActiveSetTimer && setTimer.running)}
                      style={styles.numInput}
                      value={setItem.durationSeconds ?? 45}
                      min={1}
                      max={14400}
                      fallbackValue={45}
                      onCommit={(durationSeconds) => {
                        updateSet(block.id, setItem.id, {
                          durationSeconds,
                        });
                        if (isActiveSetTimer) {
                          setSetTimer(null);
                        }
                      }}
                      placeholder="45"
                      placeholderTextColor={colors.textMuted}
                    />
                  ) : (
                    <NumericDraftInput
                      editable={!locked}
                      style={styles.numInput}
                      allowDecimal
                      value={setItem.weightKg}
                      min={0}
                      max={600}
                      fallbackValue={0}
                      onCommit={(weightKg) =>
                        updateSet(block.id, setItem.id, {
                          weightKg,
                        })
                      }
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                    />
                  )}

                  {isTimed ? (
                    <Pressable
                      disabled={locked}
                      style={[
                        styles.timedPill,
                        isActiveSetTimer && setTimer.running && styles.timedPillRunning,
                      ]}
                      onPress={() => {
                        if (isActiveSetTimer) {
                          setSetTimer((prev) =>
                            prev ? { ...prev, running: !prev.running } : null,
                          );
                        } else {
                          setSetTimer({
                            blockId: block.id,
                            setId: setItem.id,
                            remaining: setItem.durationSeconds ?? 45,
                            running: true,
                            restSeconds: block.restSeconds,
                          });
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.timedPillText,
                          isActiveSetTimer && setTimer.running && styles.timedPillTextRunning,
                        ]}
                      >
                        {isActiveSetTimer && setTimer.running
                          ? `⏸ ${formatDurationClock(displaySec)}`
                          : isActiveSetTimer
                            ? `▶ ${formatDurationClock(displaySec)}`
                            : `▶ ${formatDurationClock(displaySec)}`}
                      </Text>
                    </Pressable>
                  ) : (
                    <NumericDraftInput
                      editable={!locked}
                      style={styles.numInput}
                      value={setItem.reps ?? 10}
                      min={1}
                      max={500}
                      fallbackValue={10}
                      onCommit={(reps) =>
                        updateSet(block.id, setItem.id, {
                          reps,
                        })
                      }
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
  root: { flex: 1, backgroundColor: colors.bgPrimary, overflow: 'hidden' },
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyCard: { width: '100%', maxWidth: 460 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bgSecondary,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  topTitleGroup: { flex: 1, gap: 4 },
  sessionTitle: { ...typography.h3, color: colors.textPrimary },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  timerText: {
    ...typography.body,
    color: colors.systemBlueBright,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  topActions: { flexDirection: 'row', gap: spacing.xs + 2 },
  smallBtn: { minHeight: 40, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  hudStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceInput,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  hudStat: { flex: 1, alignItems: 'center', gap: 1 },
  hudVal: {
    ...typography.h3,
    color: colors.textPrimary,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  hudLbl: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: '700',
  },
  hudDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.borderSubtle,
  },
  restBar: {
    backgroundColor: colors.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.amber,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.xs + 2,
  },
  restTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  restLabel: { ...typography.label, color: colors.amber },
  restClock: {
    ...typography.h2,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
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
  bannerWrap: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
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
    backgroundColor: colors.systemBlueMuted,
    borderWidth: 1,
    borderColor: colors.systemBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timedPillRunning: {
    backgroundColor: colors.amberMuted,
    borderColor: colors.amber,
  },
  timedPillText: {
    ...typography.caption,
    color: colors.systemBlueBright,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  timedPillTextRunning: {
    color: colors.amber,
  },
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
