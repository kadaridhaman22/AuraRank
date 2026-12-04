import type { CompleteWorkoutRequest, CompleteWorkoutResponse } from '../schemas/workout';
import {
  ActiveWorkoutSessionSchema,
  buildCompleteWorkoutPayload,
  type ActiveWorkoutSession,
} from './sessionEngine';

export const ACTIVE_WORKOUT_STORAGE_KEY = 'aurarank:active_workout:v1';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export async function saveActiveWorkoutSession(
  storage: KeyValueStorage,
  session: ActiveWorkoutSession,
): Promise<void> {
  await storage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, JSON.stringify(session));
}

export async function loadActiveWorkoutSession(
  storage: KeyValueStorage,
): Promise<ActiveWorkoutSession | null> {
  const raw = await storage.getItem(ACTIVE_WORKOUT_STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsedJson = JSON.parse(raw);
    const validated = ActiveWorkoutSessionSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }
    // Recover safely if app crashed mid-submission
    if (validated.data.status === 'submitting') {
      return { ...validated.data, status: 'paused' };
    }
    return validated.data;
  } catch {
    return null;
  }
}

export async function clearActiveWorkoutSession(storage: KeyValueStorage): Promise<void> {
  await storage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
}

export class DuplicateSubmissionError extends Error {
  constructor() {
    super('Workout submission is already in progress.');
    this.name = 'DuplicateSubmissionError';
  }
}

export async function submitActiveWorkout(params: {
  session: ActiveWorkoutSession;
  storage: KeyValueStorage;
  submitRpc: (payload: CompleteWorkoutRequest) => Promise<CompleteWorkoutResponse>;
  nowMs?: number;
}): Promise<{
  response: CompleteWorkoutResponse;
  payload: CompleteWorkoutRequest;
}> {
  const { session, storage, submitRpc, nowMs = Date.now() } = params;

  if (session.status === 'submitting') {
    throw new DuplicateSubmissionError();
  }

  const payload = buildCompleteWorkoutPayload(session, nowMs);

  // Freeze pendingSubmission + status='submitting' BEFORE network call
  const submittingSession: ActiveWorkoutSession = {
    ...session,
    status: 'submitting',
    pendingSubmission: payload,
    lastSubmitError: null,
  };
  await saveActiveWorkoutSession(storage, submittingSession);

  try {
    const response = await submitRpc(payload);
    await clearActiveWorkoutSession(storage);
    return { response, payload };
  } catch (err) {
    // Keep session and exact idempotency payload on disk so retries never lose data or duplicate XP
    const message = err instanceof Error ? err.message : 'Network error while saving workout.';
    const failedSession: ActiveWorkoutSession = {
      ...submittingSession,
      status: 'paused',
      lastResumedAtMs: null,
      lastSubmitError: message,
    };
    await saveActiveWorkoutSession(storage, failedSession);
    throw err;
  }
}
