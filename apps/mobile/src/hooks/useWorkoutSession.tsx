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
  canEditSession,
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
  getElapsedActiveSeconds,
  getRemainingRestSeconds,
  getSessionTotals,
  loadActiveWorkoutSession,
  pauseWorkoutSession,
  removeExerciseFromSession,
  removeSetFromExercise,
  resumeWorkoutSession,
  saveActiveWorkoutSession,
  submitActiveWorkout,
  unlockPendingSession,
  updateSetInExercise,
  type ActiveSetEntry,
  type ActiveWorkoutSession,
  type CompleteWorkoutResponse,
  type Exercise,
  type TemplateExerciseSeed,
} from '@aurarank/core';
import {
  completeWorkout,
  fetchWorkoutExistsForIdempotencyKey,
} from '@/src/services/supabase/api';
import { mobileStorage } from '@/src/services/storage/asyncStorage';
import { useAuth } from '@/src/hooks/useAuthSession';

export type UnlockPendingResult = { status: 'unlocked' } | { status: 'already_saved' };

export interface WorkoutCompletionSummary {
  title: string;
  durationSeconds: number;
  exerciseCount: number;
  completedSets: number;
  workingSets: number;
  totalVolumeKg: number;
  response: CompleteWorkoutResponse;
  syncWarning?: string | null;
}

interface WorkoutSessionContextValue {
  session: ActiveWorkoutSession | null;
  restoring: boolean;
  /** True while a finished workout is being sent to the server. */
  submitting: boolean;
  elapsedSeconds: number;
  restRemainingSeconds: number;
  restTotalSeconds: number;
  lastCompletion: WorkoutCompletionSummary | null;
  startBlankWorkout: (title?: string) => Promise<void>;
  startTemplateWorkout: (params: {
    templateId?: string | null;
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
  unlockPendingSubmission: () => Promise<UnlockPendingResult>;
  cancelWorkout: () => Promise<void>;
  clearLastCompletion: () => void;
}

const WorkoutSessionContext = createContext<WorkoutSessionContextValue | undefined>(
  undefined,
);

export function WorkoutSessionProvider({ children }: { children: React.ReactNode }) {
  const { session: authSession, refreshProfile } = useAuth();
  const activeUserId = authSession?.user.id ?? null;

  const [session, setSession] = useState<ActiveWorkoutSession | null>(null);
  const [scopedUserId, setScopedUserId] = useState<string | null>(activeUserId);
  const [restoring, setRestoring] = useState(Boolean(activeUserId));
  const [submitting, setSubmitting] = useState(false);
  // Wall-clock tick used to derive elapsed active time & wall-clock rest countdown
  const [clockMs, setClockMs] = useState(() => Date.now());
  const [restEndsAtMs, setRestEndsAtMs] = useState<number | null>(null);
  const [restTotalSeconds, setRestTotalSeconds] = useState(0);
  const [lastCompletion, setLastCompletion] = useState<WorkoutCompletionSummary | null>(
    null,
  );
  const submitLockRef = useRef(false);
  // Mirrors the latest session so async checks can tell whether it changed underneath them
  const sessionRef = useRef<ActiveWorkoutSession | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  const userEpochRef = useRef(0);

  // Clear user-scoped state during render when the signed-in user changes (no effect needed)
  if (scopedUserId !== activeUserId) {
    setScopedUserId(activeUserId);
    setSession(null);
    setRestEndsAtMs(null);
    setRestTotalSeconds(0);
    setLastCompletion(null);
    setSubmitting(false);
    setRestoring(Boolean(activeUserId));
  }

  // Scope and restore unfinished workout per authenticated user
  useEffect(() => {
    activeUserIdRef.current = activeUserId;
    const epoch = ++userEpochRef.current;
    submitLockRef.current = false;

    if (!activeUserId) return;

    let cancelled = false;
    loadActiveWorkoutSession(mobileStorage, activeUserId)
      .then((restored) => {
        if (cancelled || epoch !== userEpochRef.current) return;
        if (restored) {
          setClockMs(Date.now());
          setSession(restored);
        }
      })
      .finally(() => {
        if (!cancelled && epoch === userEpochRef.current) {
          setRestoring(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  // Persist every active workout update scoped to its owner
  const updateAndPersist = useCallback(
    (updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => {
      const ownerId = activeUserIdRef.current;
      if (!ownerId) return;
      setSession((prev) => {
        if (!prev) return prev;
        if (prev.ownerUserId && prev.ownerUserId !== ownerId) return prev;
        const next = updater(prev);
        void saveActiveWorkoutSession(mobileStorage, next, ownerId);
        return next;
      });
    },
    [],
  );

  // Sets and exercises stay frozen while a finished workout waits to sync (see canEditSession)
  const editSession = useCallback(
    (updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => {
      updateAndPersist((prev) => (canEditSession(prev) ? updater(prev) : prev));
    },
    [updateAndPersist],
  );

  // Live workout clock & wall-clock rest timer ticker (keyed on presence, not session object)
  const hasSession = Boolean(session);
  useEffect(() => {
    if (!hasSession) return;
    const timer = setInterval(() => {
      setClockMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [hasSession]);

  // Derived, so no state has to be synced in an effect; getElapsedActiveSeconds clamps negative run time
  const elapsedSeconds = session ? getElapsedActiveSeconds(session, clockMs) : 0;
  const restRemainingSeconds = getRemainingRestSeconds(restEndsAtMs, clockMs);

  const startBlankWorkout = useCallback(async (title = 'Custom Workout') => {
    const ownerId = activeUserIdRef.current;
    const epoch = userEpochRef.current;
    if (!ownerId) {
      throw new Error('Sign in before starting a workout.');
    }
    const next = createActiveWorkoutSession({
      ownerUserId: ownerId,
      idempotencyKey: Crypto.randomUUID(),
      title,
      exercises: [],
    });
    await saveActiveWorkoutSession(mobileStorage, next, ownerId);
    if (epoch !== userEpochRef.current || activeUserIdRef.current !== ownerId) {
      return;
    }
    setClockMs(Date.now());
    setLastCompletion(null);
    setSession(next);
  }, []);

  const startTemplateWorkout = useCallback(
    async (params: {
      templateId?: string | null;
      title: string;
      exercises: TemplateExerciseSeed[];
    }) => {
      const ownerId = activeUserIdRef.current;
      const epoch = userEpochRef.current;
      if (!ownerId) {
        throw new Error('Sign in before starting a workout.');
      }
      const next = createActiveWorkoutSession({
        ownerUserId: ownerId,
        idempotencyKey: Crypto.randomUUID(),
        title: params.title,
        templateId: params.templateId,
        exercises: params.exercises,
      });
      await saveActiveWorkoutSession(mobileStorage, next, ownerId);
      if (epoch !== userEpochRef.current || activeUserIdRef.current !== ownerId) {
        return;
      }
      setClockMs(Date.now());
      setLastCompletion(null);
      setSession(next);
    },
    [],
  );

  const pauseWorkout = useCallback(() => {
    const now = Date.now();
    setClockMs(now);
    updateAndPersist((prev) => pauseWorkoutSession(prev, now));
  }, [updateAndPersist]);

  const resumeWorkout = useCallback(() => {
    const now = Date.now();
    setClockMs(now);
    updateAndPersist((prev) => resumeWorkoutSession(prev, now));
  }, [updateAndPersist]);

  const addExercise = useCallback(
    (exercise: Exercise, restSeconds = 90) => {
      editSession((prev) => addExerciseToSession(prev, exercise, restSeconds));
    },
    [editSession],
  );

  const removeExercise = useCallback(
    (blockId: string) => {
      editSession((prev) => removeExerciseFromSession(prev, blockId));
    },
    [editSession],
  );

  const addSet = useCallback(
    (blockId: string) => {
      editSession((prev) => addSetToExercise(prev, blockId));
    },
    [editSession],
  );

  const updateSet = useCallback(
    (blockId: string, setId: string, patch: Partial<Omit<ActiveSetEntry, 'id'>>) => {
      editSession((prev) => updateSetInExercise(prev, blockId, setId, patch));
    },
    [editSession],
  );

  const removeSet = useCallback(
    (blockId: string, setId: string) => {
      editSession((prev) => removeSetFromExercise(prev, blockId, setId));
    },
    [editSession],
  );

  const startRestTimer = useCallback((seconds: number) => {
    const now = Date.now();
    const safe = Math.max(Math.round(seconds), 1);
    setClockMs(now);
    setRestTotalSeconds(safe);
    setRestEndsAtMs(now + safe * 1000);
  }, []);

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    const now = Date.now();
    setClockMs(now);
    setRestEndsAtMs((prev) => {
      if (prev === null) return null;
      const nextEndsAt = Math.max(prev, now) + deltaSeconds * 1000;
      return nextEndsAt > now ? nextEndsAt : null;
    });
  }, []);

  const skipRestTimer = useCallback(() => {
    setRestEndsAtMs(null);
  }, []);

  const finishWorkout = useCallback(async (): Promise<WorkoutCompletionSummary> => {
    const ownerId = activeUserIdRef.current;
    const submitEpoch = userEpochRef.current;
    if (!ownerId) {
      throw new Error('Sign in before finishing a workout.');
    }
    if (!session) {
      throw new Error('No active workout session.');
    }
    if (session.ownerUserId && session.ownerUserId !== ownerId) {
      throw new Error('Active workout session belongs to a different account.');
    }
    if (submitLockRef.current) {
      throw new Error('Workout submission is already in progress.');
    }

    submitLockRef.current = true;
    setSubmitting(true);
    const nowMs = Date.now();
    const totals = getSessionTotals(session);
    const activeSec = getElapsedActiveSeconds(session, nowMs);

    try {
      const { response, payload } = await submitActiveWorkout({
        session,
        storage: mobileStorage,
        submitRpc: completeWorkout,
        ownerUserId: ownerId,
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
        syncWarning: null,
      };

      if (submitEpoch === userEpochRef.current && activeUserIdRef.current === ownerId) {
        setLastCompletion(summary);
        setSession(null);
        setRestEndsAtMs(null);

        // refreshProfile already reloads both profile and active quests under one coordinator ticket
        try {
          await refreshProfile();
        } catch {
          const withWarning: WorkoutCompletionSummary = {
            ...summary,
            syncWarning:
              'Workout saved! Dashboard stats or quests could not refresh right now and will sync on your next refresh.',
          };
          if (submitEpoch === userEpochRef.current && activeUserIdRef.current === ownerId) {
            setLastCompletion(withWarning);
          }
          return withWarning;
        }
      }

      return summary;
    } catch (err) {
      // Only reload the persisted session if the same account is still signed in
      if (submitEpoch === userEpochRef.current && activeUserIdRef.current === ownerId) {
        const reloaded = await loadActiveWorkoutSession(mobileStorage, ownerId);
        if (
          reloaded &&
          submitEpoch === userEpochRef.current &&
          activeUserIdRef.current === ownerId
        ) {
          setSession(reloaded);
        }
      }
      throw err;
    } finally {
      if (submitEpoch === userEpochRef.current) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  }, [refreshProfile, session]);

  const unlockPendingSubmission = useCallback(async (): Promise<UnlockPendingResult> => {
    const ownerId = activeUserIdRef.current;
    const epoch = userEpochRef.current;
    if (!ownerId) {
      throw new Error('Sign in before editing a workout.');
    }
    const target = session;
    if (!target || canEditSession(target)) {
      throw new Error('Nothing is waiting to sync.');
    }
    if (submitLockRef.current) {
      throw new Error('A sync is already in progress.');
    }

    // A fresh key on a workout the server already stored would double-award XP, so check first.
    const alreadySaved = await fetchWorkoutExistsForIdempotencyKey(target.idempotencyKey);
    if (alreadySaved) {
      return { status: 'already_saved' };
    }

    if (
      submitLockRef.current ||
      sessionRef.current !== target ||
      epoch !== userEpochRef.current ||
      activeUserIdRef.current !== ownerId
    ) {
      throw new Error('Workout changed while checking. Please try again.');
    }

    const unlocked = unlockPendingSession(target, Crypto.randomUUID());
    setSession(unlocked);
    await saveActiveWorkoutSession(mobileStorage, unlocked, ownerId);
    return { status: 'unlocked' };
  }, [session]);

  const cancelWorkout = useCallback(async () => {
    const ownerId = activeUserIdRef.current;
    await clearActiveWorkoutSession(mobileStorage, ownerId);
    setSession(null);
    setRestEndsAtMs(null);
  }, []);

  const clearLastCompletion = useCallback(() => {
    setLastCompletion(null);
  }, []);

  return (
    <WorkoutSessionContext.Provider
      value={{
        session,
        restoring,
        submitting,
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
        unlockPendingSubmission,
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
