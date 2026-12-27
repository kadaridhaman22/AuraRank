import { z } from 'zod';
import {
  CompleteWorkoutRequestSchema,
  ExerciseSchema,
  WorkoutSetInputSchema,
  type CompleteWorkoutRequest,
  type Exercise,
} from '../schemas/workout';
import { UuidSchema } from '../schemas/common';

export const ActiveSetEntrySchema = z.object({
  id: z.string().min(1),
  reps: z.number().int().min(1).max(500).nullable(),
  weightKg: z.number().min(0).max(600),
  durationSeconds: z.number().int().min(1).max(14400).nullable(),
  isWarmup: z.boolean(),
  completed: z.boolean(),
});
export type ActiveSetEntry = z.infer<typeof ActiveSetEntrySchema>;

export const ActiveExerciseBlockSchema = z.object({
  id: z.string().min(1),
  exercise: ExerciseSchema,
  restSeconds: z.number().int().min(10).max(600),
  sets: z.array(ActiveSetEntrySchema),
});
export type ActiveExerciseBlock = z.infer<typeof ActiveExerciseBlockSchema>;

export const ActiveWorkoutSessionSchema = z.object({
  ownerUserId: UuidSchema.optional(),
  idempotencyKey: UuidSchema,
  title: z.string().min(1).max(100),
  templateId: UuidSchema.nullable(),
  status: z.enum(['active', 'paused', 'submitting']),
  startedAtIso: z.string(),
  lastResumedAtMs: z.number().nullable(),
  accumulatedActiveMs: z.number().nonnegative(),
  exercises: z.array(ActiveExerciseBlockSchema),
  pendingSubmission: CompleteWorkoutRequestSchema.nullable(),
  lastSubmitError: z.string().nullable(),
});
export type ActiveWorkoutSession = z.infer<typeof ActiveWorkoutSessionSchema>;

export interface TemplateExerciseSeed {
  exercise: Exercise;
  targetSets: number;
  targetRepsMin: number | null;
  targetDurationSeconds: number | null;
  restSeconds: number;
}

export function createActiveWorkoutSession(params: {
  ownerUserId?: string;
  idempotencyKey: string;
  title: string;
  templateId?: string | null;
  exercises?: TemplateExerciseSeed[];
  nowMs?: number;
  makeId?: () => string;
}): ActiveWorkoutSession {
  const nowMs = params.nowMs ?? Date.now();
  const makeId = params.makeId ?? defaultLocalId;
  const blocks: ActiveExerciseBlock[] = (params.exercises ?? []).map((seed) => {
    const isTimed =
      seed.exercise.category === 'cardio' ||
      (seed.targetDurationSeconds !== null && seed.targetRepsMin === null);
    const sets: ActiveSetEntry[] = Array.from({ length: Math.max(seed.targetSets, 1) }, () => ({
      id: makeId(),
      reps: isTimed ? null : (seed.targetRepsMin ?? 10),
      weightKg: 0,
      durationSeconds: isTimed ? (seed.targetDurationSeconds ?? 45) : null,
      isWarmup: false,
      completed: false,
    }));

    return {
      id: makeId(),
      exercise: seed.exercise,
      restSeconds: seed.restSeconds,
      sets,
    };
  });

  return {
    ...(params.ownerUserId ? { ownerUserId: params.ownerUserId } : {}),
    idempotencyKey: params.idempotencyKey,
    title: params.title.trim() || 'Workout Session',
    templateId: params.templateId ?? null,
    status: 'active',
    startedAtIso: new Date(nowMs).toISOString(),
    lastResumedAtMs: nowMs,
    accumulatedActiveMs: 0,
    exercises: blocks,
    pendingSubmission: null,
    lastSubmitError: null,
  };
}

export function getElapsedActiveSeconds(
  session: ActiveWorkoutSession,
  nowMs: number = Date.now(),
): number {
  const runningMs =
    session.status === 'active' && session.lastResumedAtMs !== null
      ? Math.max(nowMs - session.lastResumedAtMs, 0)
      : 0;
  return Math.floor((session.accumulatedActiveMs + runningMs) / 1000);
}

/**
 * Computes remaining rest timer seconds from an absolute wall-clock end timestamp
 * so rest countdowns stay accurate across renders and app backgrounding.
 */
export function getRemainingRestSeconds(
  restEndsAtMs: number | null,
  nowMs: number = Date.now(),
): number {
  if (restEndsAtMs === null || !Number.isFinite(restEndsAtMs)) return 0;
  return Math.max(Math.ceil((restEndsAtMs - nowMs) / 1000), 0);
}

export function pauseWorkoutSession(
  session: ActiveWorkoutSession,
  nowMs: number = Date.now(),
): ActiveWorkoutSession {
  if (session.status !== 'active') return session;
  const runningMs =
    session.lastResumedAtMs !== null ? Math.max(nowMs - session.lastResumedAtMs, 0) : 0;
  return {
    ...session,
    status: 'paused',
    lastResumedAtMs: null,
    accumulatedActiveMs: session.accumulatedActiveMs + runningMs,
  };
}

export function resumeWorkoutSession(
  session: ActiveWorkoutSession,
  nowMs: number = Date.now(),
): ActiveWorkoutSession {
  if (session.status !== 'paused') return session;
  return {
    ...session,
    status: 'active',
    lastResumedAtMs: nowMs,
  };
}

export function addExerciseToSession(
  session: ActiveWorkoutSession,
  exercise: Exercise,
  restSeconds: number = 90,
  makeId: () => string = defaultLocalId,
): ActiveWorkoutSession {
  const isTimed = exercise.category === 'cardio';
  const initialSet: ActiveSetEntry = {
    id: makeId(),
    reps: isTimed ? null : 10,
    weightKg: 0,
    durationSeconds: isTimed ? 60 : null,
    isWarmup: false,
    completed: false,
  };

  return {
    ...session,
    pendingSubmission: null,
    exercises: [
      ...session.exercises,
      {
        id: makeId(),
        exercise,
        restSeconds,
        sets: [initialSet],
      },
    ],
  };
}

export function removeExerciseFromSession(
  session: ActiveWorkoutSession,
  blockId: string,
): ActiveWorkoutSession {
  return {
    ...session,
    pendingSubmission: null,
    exercises: session.exercises.filter((b) => b.id !== blockId),
  };
}

export function addSetToExercise(
  session: ActiveWorkoutSession,
  blockId: string,
  makeId: () => string = defaultLocalId,
): ActiveWorkoutSession {
  return {
    ...session,
    pendingSubmission: null,
    exercises: session.exercises.map((block) => {
      if (block.id !== blockId) return block;
      const prev = block.sets[block.sets.length - 1];
      const isTimed = block.exercise.category === 'cardio';
      const nextSet: ActiveSetEntry = {
        id: makeId(),
        reps: prev ? prev.reps : isTimed ? null : 10,
        weightKg: prev ? prev.weightKg : 0,
        durationSeconds: prev ? prev.durationSeconds : isTimed ? 60 : null,
        isWarmup: false,
        completed: false,
      };
      return { ...block, sets: [...block.sets, nextSet] };
    }),
  };
}

export function updateSetInExercise(
  session: ActiveWorkoutSession,
  blockId: string,
  setId: string,
  patch: Partial<Omit<ActiveSetEntry, 'id'>>,
): ActiveWorkoutSession {
  return {
    ...session,
    pendingSubmission: null,
    exercises: session.exercises.map((block) => {
      if (block.id !== blockId) return block;
      return {
        ...block,
        sets: block.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
      };
    }),
  };
}

export function removeSetFromExercise(
  session: ActiveWorkoutSession,
  blockId: string,
  setId: string,
): ActiveWorkoutSession {
  return {
    ...session,
    pendingSubmission: null,
    exercises: session.exercises.map((block) => {
      if (block.id !== blockId) return block;
      return {
        ...block,
        sets: block.sets.filter((s) => s.id !== setId),
      };
    }),
  };
}

export function buildCompleteWorkoutPayload(
  session: ActiveWorkoutSession,
  nowMs: number = Date.now(),
): CompleteWorkoutRequest {
  // Reuse frozen submission payload across network retries so timestamps & idempotency stay identical
  if (session.pendingSubmission) {
    return session.pendingSubmission;
  }

  const completedSets: Array<z.infer<typeof WorkoutSetInputSchema>> = [];
  for (const block of session.exercises) {
    for (const set of block.sets) {
      if (!set.completed) continue;
      completedSets.push(
        WorkoutSetInputSchema.parse({
          exercise_id: block.exercise.id,
          reps: set.reps,
          weight_kg: set.weightKg,
          duration_seconds: set.durationSeconds,
          is_warmup: set.isWarmup,
        }),
      );
    }
  }

  if (completedSets.length === 0) {
    throw new Error('Complete at least one set before finishing your workout.');
  }
  if (completedSets.length > 60) {
    throw new Error('Maximum 60 completed sets per workout.');
  }

  const startedAtMs = Date.parse(session.startedAtIso);
  if (!Number.isFinite(startedAtMs)) {
    throw new Error('Invalid workout start timestamp.');
  }

  const wallSeconds = Math.floor((nowMs - startedAtMs) / 1000);
  if (wallSeconds < 60) {
    throw new Error('Workouts must be at least 1 minute long before saving.');
  }
  if (wallSeconds > 14400) {
    throw new Error('Workouts cannot exceed 4 hours total duration (including pauses).');
  }

  const elapsedSeconds = getElapsedActiveSeconds(session, nowMs);
  if (elapsedSeconds < 60) {
    throw new Error('Workouts must have at least 1 minute of active time before saving.');
  }
  if (elapsedSeconds > 14400) {
    throw new Error('Active workout duration cannot exceed 4 hours.');
  }

  const activeSeconds = Math.min(elapsedSeconds, wallSeconds);
  const endedAtIso = new Date(nowMs).toISOString();
  const startedAtIso = new Date(startedAtMs).toISOString();
  const pausedSeconds = wallSeconds - activeSeconds;

  return CompleteWorkoutRequestSchema.parse({
    p_idempotency_key: session.idempotencyKey,
    p_title: session.title,
    p_started_at: startedAtIso,
    p_ended_at: endedAtIso,
    p_active_seconds: activeSeconds,
    p_paused_seconds: pausedSeconds,
    p_template_id: session.templateId,
    p_sets: completedSets,
  });
}

export function getSessionTotals(session: ActiveWorkoutSession) {
  let completedSets = 0;
  let workingSets = 0;
  let totalVolumeKg = 0;
  const exerciseIds = new Set<string>();

  for (const block of session.exercises) {
    let blockHasCompleted = false;
    for (const set of block.sets) {
      if (!set.completed) continue;
      blockHasCompleted = true;
      completedSets += 1;
      if (!set.isWarmup) {
        workingSets += 1;
        if (set.reps !== null && set.weightKg > 0) {
          totalVolumeKg += set.reps * set.weightKg;
        }
      }
    }
    if (blockHasCompleted) {
      exerciseIds.add(block.exercise.id);
    }
  }

  return {
    exerciseCount: exerciseIds.size,
    completedSets,
    workingSets,
    totalVolumeKg: Math.round(totalVolumeKg),
  };
}

let localCounter = 0;
function defaultLocalId(): string {
  localCounter += 1;
  return `local_${Date.now()}_${localCounter}`;
}
