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

export function getActiveWorkoutStorageKey(ownerUserId?: string | null): string {
  const normalized = ownerUserId?.trim();
  return normalized ? `${ACTIVE_WORKOUT_STORAGE_KEY}:${normalized}` : ACTIVE_WORKOUT_STORAGE_KEY;
}

export async function saveActiveWorkoutSession(
  storage: KeyValueStorage,
  session: ActiveWorkoutSession,
  ownerUserId?: string | null,
): Promise<void> {
  const resolvedOwner = ownerUserId ?? session.ownerUserId ?? null;
  const sessionToPersist: ActiveWorkoutSession =
    resolvedOwner && session.ownerUserId !== resolvedOwner
      ? { ...session, ownerUserId: resolvedOwner }
      : session;

  await storage.setItem(
    getActiveWorkoutStorageKey(resolvedOwner),
    JSON.stringify(sessionToPersist),
  );
}

export async function loadActiveWorkoutSession(
  storage: KeyValueStorage,
  ownerUserId?: string | null,
): Promise<ActiveWorkoutSession | null> {
  const raw = await storage.getItem(getActiveWorkoutStorageKey(ownerUserId));
  if (!raw) return null;

  try {
    const parsedJson = JSON.parse(raw);
    const validated = ActiveWorkoutSessionSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }
    if (ownerUserId && validated.data.ownerUserId && validated.data.ownerUserId !== ownerUserId) {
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

export async function clearActiveWorkoutSession(
  storage: KeyValueStorage,
  ownerUserId?: string | null,
): Promise<void> {
  await storage.removeItem(getActiveWorkoutStorageKey(ownerUserId));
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
  ownerUserId?: string | null;
  nowMs?: number;
}): Promise<{
  response: CompleteWorkoutResponse;
  payload: CompleteWorkoutRequest;
}> {
  const { session, storage, submitRpc, ownerUserId, nowMs = Date.now() } = params;
  const resolvedOwner = ownerUserId ?? session.ownerUserId ?? null;

  if (ownerUserId && session.ownerUserId && session.ownerUserId !== ownerUserId) {
    throw new Error('Active workout session belongs to a different account.');
  }

  if (session.status === 'submitting') {
    throw new DuplicateSubmissionError();
  }

  const payload = buildCompleteWorkoutPayload(session, nowMs);

  // Freeze pendingSubmission + status='submitting' BEFORE network call
  const submittingSession: ActiveWorkoutSession = {
    ...session,
    ...(resolvedOwner ? { ownerUserId: resolvedOwner } : {}),
    status: 'submitting',
    pendingSubmission: payload,
    lastSubmitError: null,
  };
  await saveActiveWorkoutSession(storage, submittingSession, resolvedOwner);

  try {
    const response = await submitRpc(payload);
    await clearActiveWorkoutSession(storage, resolvedOwner);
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
    await saveActiveWorkoutSession(storage, failedSession, resolvedOwner);
    throw err;
  }
}
