import type { ActiveWorkoutSession } from './sessionEngine';

export interface PendingSyncState {
  /** A finished workout is still frozen on this device and has not been saved to the server. */
  pending: boolean;
  /** A submit request is currently in flight. */
  inFlight: boolean;
  /** Last RPC/network error recorded for this submission, or null. */
  lastError: string | null;
  /** Reused on every retry so the server never awards XP twice. */
  idempotencyKey: string;
}

/**
 * Describes the unsaved-workout state for banners on Workout Hub and Active Workout.
 * Returns null when there is nothing waiting to sync.
 */
export function getPendingSyncState(
  session: ActiveWorkoutSession | null,
): PendingSyncState | null {
  if (!session || !session.pendingSubmission) return null;
  return {
    pending: true,
    inFlight: session.status === 'submitting',
    lastError: session.lastSubmitError,
    idempotencyKey: session.idempotencyKey,
  };
}

/** False while a finished workout is frozen for sync; sets and exercises must not change then. */
export function canEditSession(session: ActiveWorkoutSession): boolean {
  return session.pendingSubmission === null;
}

/**
 * Clears a frozen submission and assigns a fresh idempotency key so the workout can be changed
 * and re-sent as a new workout. Callers must first confirm the old key was never saved.
 */
export function unlockPendingSession(
  session: ActiveWorkoutSession,
  freshIdempotencyKey: string,
): ActiveWorkoutSession {
  if (!session.pendingSubmission) return session;
  return {
    ...session,
    idempotencyKey: freshIdempotencyKey,
    pendingSubmission: null,
    lastSubmitError: null,
  };
}

export const ALREADY_SAVED_NOTICE =
  'This workout is already saved on the server, so changing its sets would create a duplicate. Tap Retry Sync to view the saved result.';

export const IDEMPOTENT_REPLAY_NOTICE =
  'This workout was already recorded on the server; showing your saved result.';
