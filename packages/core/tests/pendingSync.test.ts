import { describe, expect, it } from 'vitest';
import {
  canEditSession,
  createActiveWorkoutSession,
  getPendingSyncState,
  unlockPendingSession,
  type CompleteWorkoutRequest,
} from '../src/index';

const KEY = '33333333-3333-4333-8333-333333333333';

const payload: CompleteWorkoutRequest = {
  p_idempotency_key: KEY,
  p_title: 'Push Day',
  p_started_at: '2026-12-10T10:00:00.000Z',
  p_ended_at: '2026-12-10T10:30:00.000Z',
  p_active_seconds: 1500,
  p_paused_seconds: 300,
  p_template_id: null,
  p_sets: [],
};

describe('getPendingSyncState', () => {
  it('returns null when there is no session', () => {
    expect(getPendingSyncState(null)).toBeNull();
  });

  it('returns null for an unfinished session with nothing frozen for sync', () => {
    const session = createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' });
    expect(getPendingSyncState(session)).toBeNull();
  });

  it('reports a frozen submission with its idempotency key and last error', () => {
    const session = {
      ...createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' }),
      status: 'paused' as const,
      pendingSubmission: payload,
      lastSubmitError: 'Network request failed',
    };

    expect(getPendingSyncState(session)).toEqual({
      pending: true,
      inFlight: false,
      lastError: 'Network request failed',
      idempotencyKey: KEY,
    });
  });

  it('marks a submission that is currently in flight', () => {
    const session = {
      ...createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' }),
      status: 'submitting' as const,
      pendingSubmission: payload,
      lastSubmitError: null,
    };

    expect(getPendingSyncState(session)?.inFlight).toBe(true);
    expect(getPendingSyncState(session)?.lastError).toBeNull();
  });
});

describe('edit lock', () => {
  const NEW_KEY = '66666666-6666-4666-8666-666666666666';

  function frozen() {
    return {
      ...createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' }),
      status: 'paused' as const,
      pendingSubmission: payload,
      lastSubmitError: 'Network request failed',
    };
  }

  it('allows edits when nothing is waiting to sync', () => {
    expect(canEditSession(createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' }))).toBe(true);
  });

  it('blocks edits while a submission is frozen', () => {
    expect(canEditSession(frozen())).toBe(false);
  });

  it('unlocks with a fresh idempotency key and clears the frozen payload and error', () => {
    const unlocked = unlockPendingSession(frozen(), NEW_KEY);

    expect(unlocked.idempotencyKey).toBe(NEW_KEY);
    expect(unlocked.pendingSubmission).toBeNull();
    expect(unlocked.lastSubmitError).toBeNull();
    expect(canEditSession(unlocked)).toBe(true);
  });

  it('leaves a session without a frozen submission unchanged', () => {
    const session = createActiveWorkoutSession({ idempotencyKey: KEY, title: 'Push Day' });
    expect(unlockPendingSession(session, NEW_KEY)).toBe(session);
  });
});
