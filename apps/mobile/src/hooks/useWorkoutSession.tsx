import * as Crypto from 'expo-crypto';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  addExerciseToSession,
  addSetToExercise,
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
  getElapsedActiveSeconds,
  getSessionTotals,
  loadActiveWorkoutSession,
  pauseWorkoutSession,
  removeExerciseFromSession,
  removeSetFromExercise,
  resumeWorkoutSession,
  saveActiveWorkoutSession,
  submitActiveWorkout,
  updateSetInExercise,
  type ActiveSetEntry,
  type ActiveWorkoutSession,
  type CompleteWorkoutResponse,
  type Exercise,
  type TemplateExerciseSeed,
} from '@aurarank/core';
import { completeWorkout } from '@/src/services/supabase/api';
import { mobileStorage } from '@/src/services/storage/asyncStorage';
import { useAuth } from '@/src/hooks/useAuthSession';

export interface WorkoutCompletionSummary {
  title: string;
  durationSeconds: number;
  exerciseCount: number;
  completedSets: number;
  workingSets: number;
  totalVolumeKg: number;
  response: CompleteWorkoutResponse;
}

interface WorkoutSessionContextValue {
  session: ActiveWorkoutSession | null;
  restoring: boolean;
  elapsedSeconds: number;
  restRemainingSeconds: number;
  restTotalSeconds: number;
  lastCompletion: WorkoutCompletionSummary | null;
  startBlankWorkout: (title?: string) => Promise<void>;
  startTemplateWorkout: (params: {
    templateId: string;
    title: string;
    exercises: TemplateExerciseSeed[];
  }) => Promise<void>;
  pauseWorkout: () => void;
  resumeWorkout: () => void;
  addExercise: (exercise: Exercise, restSeconds?: number) => void;
  removeExercise: (blockId: string) => void;
  addSet: (blockId: string) => void;
  updateSet: (
    blockId: string,
    setId: string,
    patch: Partial<Omit<ActiveSetEntry, 'id'>>,
  ) => void;
  removeSet: (blockId: string, setId: string) => void;
  startRestTimer: (seconds: number) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  skipRestTimer: () => void;
  finishWorkout: () => Promise<WorkoutCompletionSummary>;
  cancelWorkout: () => Promise<void>;
  clearLastCompletion: () => void;
}

const WorkoutSessionContext = createContext<WorkoutSessionContextValue | undefined>(
  undefined,
);

export function WorkoutSessionProvider({ children }: { children: React.ReactNode }) {
  const { refreshProfile, refreshQuests } = useAuth();
  const [session, setSession] = useState<ActiveWorkoutSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRemainingSeconds, setRestRemainingSeconds] = useState(0);
  const [restTotalSeconds, setRestTotalSeconds] = useState(0);
  const [lastCompletion, setLastCompletion] = useState<WorkoutCompletionSummary | null>(
    null,
  );
  const submitLockRef = useRef(false);

  // Restore unfinished workout on app startup
  useEffect(() => {
    let mounted = true;
    loadActiveWorkoutSession(mobileStorage)
      .then((restored) => {
        if (!mounted) return;
        if (restored) {
          setSession(restored);
          setElapsedSeconds(getElapsedActiveSeconds(restored));
        }
      })
      .finally(() => {
        if (mounted) setRestoring(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every active workout update locally
  const updateAndPersist = useCallback(
    (updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => {
      setSession((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        void saveActiveWorkoutSession(mobileStorage, next);
        return next;
      });
    },
    [],
  );

  // Live workout clock & rest timer ticker
  useEffect(() => {
    if (!session) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(getElapsedActiveSeconds(session));
    const timer = setInterval(() => {
      setElapsedSeconds(getElapsedActiveSeconds(session));
      setRestRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [session]);

  const startBlankWorkout = useCallback(async (title = 'Custom Workout') => {
    const next = createActiveWorkoutSession({
      idempotencyKey: Crypto.randomUUID(),
      title,
      exercises: [],
    });
    setLastCompletion(null);
    setSession(next);
    await saveActiveWorkoutSession(mobileStorage, next);
  }, []);

  const startTemplateWorkout = useCallback(
    async (params: {
      templateId: string;
      title: string;
      exercises: TemplateExerciseSeed[];
    }) => {
      const next = createActiveWorkoutSession({
        idempotencyKey: Crypto.randomUUID(),
        title: params.title,
        templateId: params.templateId,
        exercises: params.exercises,
      });
      setLastCompletion(null);
      setSession(next);
      await saveActiveWorkoutSession(mobileStorage, next);
    },
    [],
  );

  const pauseWorkout = useCallback(() => {
    updateAndPersist((prev) => pauseWorkoutSession(prev));
  }, [updateAndPersist]);

  const resumeWorkout = useCallback(() => {
    updateAndPersist((prev) => resumeWorkoutSession(prev));
  }, [updateAndPersist]);

  const addExercise = useCallback(
    (exercise: Exercise, restSeconds = 90) => {
      updateAndPersist((prev) => addExerciseToSession(prev, exercise, restSeconds));
    },
    [updateAndPersist],
  );

  const removeExercise = useCallback(
    (blockId: string) => {
      updateAndPersist((prev) => removeExerciseFromSession(prev, blockId));
    },
    [updateAndPersist],
  );

  const addSet = useCallback(
    (blockId: string) => {
      updateAndPersist((prev) => addSetToExercise(prev, blockId));
    },
    [updateAndPersist],
  );

  const updateSet = useCallback(
    (blockId: string, setId: string, patch: Partial<Omit<ActiveSetEntry, 'id'>>) => {
      updateAndPersist((prev) => updateSetInExercise(prev, blockId, setId, patch));
    },
    [updateAndPersist],
  );

  const removeSet = useCallback(
    (blockId: string, setId: string) => {
      updateAndPersist((prev) => removeSetFromExercise(prev, blockId, setId));
    },
    [updateAndPersist],
  );

  const startRestTimer = useCallback((seconds: number) => {
    const safe = Math.max(Math.round(seconds), 1);
    setRestTotalSeconds(safe);
    setRestRemainingSeconds(safe);
  }, []);

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    setRestRemainingSeconds((prev) => Math.max(prev + deltaSeconds, 0));
  }, []);

  const skipRestTimer = useCallback(() => {
    setRestRemainingSeconds(0);
  }, []);

  const finishWorkout = useCallback(async (): Promise<WorkoutCompletionSummary> => {
    if (!session) {
      throw new Error('No active workout session.');
    }
    if (submitLockRef.current) {
      throw new Error('Workout submission is already in progress.');
    }

    submitLockRef.current = true;
    const nowMs = Date.now();
    const totals = getSessionTotals(session);
    const activeSec = getElapsedActiveSeconds(session, nowMs);

    try {
      const { response, payload } = await submitActiveWorkout({
        session,
        storage: mobileStorage,
        submitRpc: completeWorkout,
        nowMs,
      });

      const finalDurationSeconds = Math.max(
        Math.round(
          (Date.parse(payload.p_ended_at) - Date.parse(payload.p_started_at)) / 1000,
        ),
        activeSec,
      );

      const summary: WorkoutCompletionSummary = {
        title: payload.p_title,
        durationSeconds: finalDurationSeconds,
        exerciseCount: totals.exerciseCount,
        completedSets: totals.completedSets,
        workingSets: totals.workingSets,
        totalVolumeKg: totals.totalVolumeKg,
        response,
      };

      setLastCompletion(summary);
      setSession(null);
      setRestRemainingSeconds(0);
      await refreshProfile();
      await refreshQuests();
      return summary;
    } catch (err) {
      // Reload persisted failed session (with preserved pendingSubmission & lastSubmitError)
      const reloaded = await loadActiveWorkoutSession(mobileStorage);
      if (reloaded) {
        setSession(reloaded);
      }
      throw err;
    } finally {
      submitLockRef.current = false;
    }
  }, [refreshProfile, refreshQuests, session]);

  const cancelWorkout = useCallback(async () => {
    await clearActiveWorkoutSession(mobileStorage);
    setSession(null);
    setRestRemainingSeconds(0);
  }, []);

  const clearLastCompletion = useCallback(() => {
    setLastCompletion(null);
  }, []);

  return (
    <WorkoutSessionContext.Provider
      value={{
        session,
        restoring,
        elapsedSeconds,
        restRemainingSeconds,
        restTotalSeconds,
        lastCompletion,
        startBlankWorkout,
        startTemplateWorkout,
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
        cancelWorkout,
        clearLastCompletion,
      }}
    >
      {children}
    </WorkoutSessionContext.Provider>
  );
}

export function useWorkoutSession(): WorkoutSessionContextValue {
  const ctx = useContext(WorkoutSessionContext);
  if (!ctx) {
    throw new Error('useWorkoutSession must be used inside WorkoutSessionProvider.');
  }
  return ctx;
}
