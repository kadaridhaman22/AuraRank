import { describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_WORKOUT_STORAGE_KEY,
  DuplicateSubmissionError,
  addExerciseToSession,
  addSetToExercise,
  buildCompleteWorkoutPayload,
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
  updateSetInExercise,
  type CompleteWorkoutResponse,
  type Exercise,
  type KeyValueStorage,
} from '../src/index';

const pushUp: Exercise = {
  id: '11111111-1111-4111-8111-111111111111',
  created_by: null,
  slug: 'push-up',
  name: 'Push-Up',
  category: 'bodyweight',
  primary_muscle: 'chest',
  equipment: 'bodyweight',
  is_verified: true,
};

const plank: Exercise = {
  id: '22222222-2222-4222-8222-222222222222',
  created_by: null,
  slug: 'plank',
  name: 'Plank',
  category: 'cardio',
  primary_muscle: 'core',
  equipment: 'bodyweight',
  is_verified: true,
};

function createMemoryStorage(): KeyValueStorage & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async getItem(key) {
      return store.get(key) ?? null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
    async removeItem(key) {
      store.delete(key);
    },
  };
}

describe('Workout session state transitions & persistence', () => {
  it('handles start, pause, resume, and accurate active elapsed seconds', () => {
    const t0 = 1_700_000_000_000;
    let session = createActiveWorkoutSession({
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Push Day',
      nowMs: t0,
    });

    expect(session.status).toBe('active');
    expect(getElapsedActiveSeconds(session, t0 + 120_000)).toBe(120);

    // Pause at +2m, stay paused for 5m, resume at +7m
    session = pauseWorkoutSession(session, t0 + 120_000);
    expect(session.status).toBe('paused');
    expect(getElapsedActiveSeconds(session, t0 + 420_000)).toBe(120);

    session = resumeWorkoutSession(session, t0 + 420_000);
    expect(session.status).toBe('active');
    // At +8m, active time should be 2m + 1m = 180s (not 8m!)
    expect(getElapsedActiveSeconds(session, t0 + 480_000)).toBe(180);

    // Log a completed set so buildCompleteWorkoutPayload freezes split timing accurately
    session = addExerciseToSession(session, pushUp);
    const block = session.exercises[0];
    session = updateSetInExercise(session, block.id, block.sets[0].id, {
      reps: 12,
      completed: true,
    });

    const payload = buildCompleteWorkoutPayload(session, t0 + 480_000);
    expect(payload.p_active_seconds).toBe(180);
    expect(payload.p_paused_seconds).toBe(300);
    expect(payload.p_active_seconds + payload.p_paused_seconds).toBe(480);

    // Active time < 60s must be rejected even if total wall-clock duration >= 60s
    let shortActiveSession = createActiveWorkoutSession({
      idempotencyKey: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      title: 'Mostly Paused',
      nowMs: t0,
    });
    shortActiveSession = addExerciseToSession(shortActiveSession, pushUp);
    const shortBlock = shortActiveSession.exercises[0];
    shortActiveSession = updateSetInExercise(shortActiveSession, shortBlock.id, shortBlock.sets[0].id, {
      reps: 8,
      completed: true,
    });
    shortActiveSession = pauseWorkoutSession(shortActiveSession, t0 + 45_000);
    expect(() => buildCompleteWorkoutPayload(shortActiveSession, t0 + 180_000)).toThrow(
      'at least 1 minute of active time',
    );
  });

  it('supports adding/removing exercises & sets, 0 kg bodyweight, timed sets, and warmups', () => {
    const t0 = 1_700_000_000_000;
    let session = createActiveWorkoutSession({
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Blank Session',
      nowMs: t0,
    });

    session = addExerciseToSession(session, pushUp, 60);
    session = addExerciseToSession(session, plank, 45);
    expect(session.exercises).toHaveLength(2);

    const pushBlock = session.exercises[0];
    session = addSetToExercise(session, pushBlock.id);
    const updatedPushBlock = session.exercises[0];
    expect(updatedPushBlock.sets).toHaveLength(2);

    // Set 1 = warmup bodyweight 0kg, Set 2 = working set
    session = updateSetInExercise(session, pushBlock.id, updatedPushBlock.sets[0].id, {
      reps: 10,
      weightKg: 0,
      isWarmup: true,
      completed: true,
    });
    session = updateSetInExercise(session, pushBlock.id, updatedPushBlock.sets[1].id, {
      reps: 15,
      weightKg: 0,
      isWarmup: false,
      completed: true,
    });

    // Plank timed set
    const plankBlock = session.exercises[1];
    session = updateSetInExercise(session, plankBlock.id, plankBlock.sets[0].id, {
      durationSeconds: 60,
      completed: true,
    });

    const totals = getSessionTotals(session);
    expect(totals.exerciseCount).toBe(2);
    expect(totals.completedSets).toBe(3);
    expect(totals.workingSets).toBe(2);

    const payload = buildCompleteWorkoutPayload(session, t0 + 900_000);
    expect(payload.p_sets).toHaveLength(3);
    expect(payload.p_sets[0].is_warmup).toBe(true);
    expect(payload.p_sets[0].weight_kg).toBe(0);
    expect(payload.p_sets[2].duration_seconds).toBe(60);

    // Remove set and exercise cleanly
    session = removeSetFromExercise(session, pushBlock.id, updatedPushBlock.sets[0].id);
    expect(session.exercises[0].sets).toHaveLength(1);
    session = removeExerciseFromSession(session, plankBlock.id);
    expect(session.exercises).toHaveLength(1);
  });

  it('persists and restores unfinished workouts across app restart and handles corrupt data', async () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    let session = createActiveWorkoutSession({
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Home Circuit',
      nowMs: t0,
    });
    session = addExerciseToSession(session, pushUp);
    session = pauseWorkoutSession(session, t0 + 180_000);

    await saveActiveWorkoutSession(storage, session);
    const restored = await loadActiveWorkoutSession(storage);
    expect(restored).not.toBeNull();
    expect(restored?.idempotencyKey).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    expect(restored?.status).toBe('paused');
    expect(getElapsedActiveSeconds(restored!, t0 + 999_000)).toBe(180);

    // Recover from a mid-submit crash state safely back to paused
    await saveActiveWorkoutSession(storage, { ...session, status: 'submitting' });
    const crashRecovered = await loadActiveWorkoutSession(storage);
    expect(crashRecovered?.status).toBe('paused');

    // Corrupt storage falls back safely to null
    await storage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, '{broken-json');
    expect(await loadActiveWorkoutSession(storage)).toBeNull();
  });

  it('preserves session & idempotency_key on failed submit, blocks duplicate submits, and clears on success', async () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;
    const idempotencyKey = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    let session = createActiveWorkoutSession({
      idempotencyKey,
      title: 'Evening Lift',
      nowMs: t0,
    });
    session = addExerciseToSession(session, pushUp);
    const block = session.exercises[0];
    session = updateSetInExercise(session, block.id, block.sets[0].id, {
      reps: 12,
      weightKg: 0,
      completed: true,
    });

    // Reject duplicate concurrent submission
    await expect(
      submitActiveWorkout({
        session: { ...session, status: 'submitting' },
        storage,
        submitRpc: vi.fn(),
        nowMs: t0 + 700_000,
      }),
    ).rejects.toBeInstanceOf(DuplicateSubmissionError);

    // First network attempt fails -> session MUST stay persisted with exact frozen payload
    const failingRpc = vi.fn().mockRejectedValue(new Error('Network offline'));
    await expect(
      submitActiveWorkout({
        session,
        storage,
        submitRpc: failingRpc,
        nowMs: t0 + 700_000,
      }),
    ).rejects.toThrow('Network offline');

    const persistedAfterFailure = await loadActiveWorkoutSession(storage);
    expect(persistedAfterFailure).not.toBeNull();
    expect(persistedAfterFailure?.idempotencyKey).toBe(idempotencyKey);
    expect(persistedAfterFailure?.pendingSubmission?.p_idempotency_key).toBe(idempotencyKey);
    expect(persistedAfterFailure?.lastSubmitError).toBe('Network offline');

    const firstStartAt = persistedAfterFailure?.pendingSubmission?.p_started_at;
    const firstEndAt = persistedAfterFailure?.pendingSubmission?.p_ended_at;

    // Retry with later clock -> MUST send identical idempotencyKey and frozen timestamps
    const mockResp: CompleteWorkoutResponse = {
      status: 'completed',
      workout_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      xp_awarded: 120,
      char_xp_gained: 120,
      validation_status: 'valid',
      account_xp: 120,
      account_level: 1,
      rank_tier: 'E',
      char_level: 1,
      prs_hit: 0,
      streak_weeks: 1,
      achievements_unlocked: [],
    };
    const succeedingRpc = vi.fn().mockResolvedValue(mockResp);

    const result = await submitActiveWorkout({
      session: persistedAfterFailure!,
      storage,
      submitRpc: succeedingRpc,
      nowMs: t0 + 999_000,
    });

    expect(succeedingRpc).toHaveBeenCalledTimes(1);
    const sentPayload = succeedingRpc.mock.calls[0][0];
    expect(sentPayload.p_idempotency_key).toBe(idempotencyKey);
    expect(sentPayload.p_started_at).toBe(firstStartAt);
    expect(sentPayload.p_ended_at).toBe(firstEndAt);
    expect(result.response.xp_awarded).toBe(120);

    // Cleared only after confirmed backend completion
    expect(await loadActiveWorkoutSession(storage)).toBeNull();
  });

  it('isolates saved sessions by ownerUserId while letting the owner resume after signing back in', async () => {
    const storage = createMemoryStorage();
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';
    const t0 = 1_700_000_000_000;

    let sessionA = createActiveWorkoutSession({
      ownerUserId: userA,
      idempotencyKey: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      title: 'User A Push',
      nowMs: t0,
    });
    sessionA = addExerciseToSession(sessionA, pushUp);
    sessionA = pauseWorkoutSession(sessionA, t0 + 120_000);
    await saveActiveWorkoutSession(storage, sessionA, userA);

    // User B signs in on the same device: must NOT see User A's session
    expect(await loadActiveWorkoutSession(storage, userB)).toBeNull();

    // User A signs back in: resumes User A's paused session cleanly
    const resumedA = await loadActiveWorkoutSession(storage, userA);
    expect(resumedA).not.toBeNull();
    expect(resumedA?.ownerUserId).toBe(userA);
    expect(resumedA?.title).toBe('User A Push');

    // Cross-user submission is rejected even if a session object is passed manually
    await expect(
      submitActiveWorkout({
        session: sessionA,
        storage,
        submitRpc: vi.fn(),
        ownerUserId: userB,
        nowMs: t0 + 300_000,
      }),
    ).rejects.toThrow('different account');
  });

  it('rejects workouts whose wall-clock duration exceeds the 4-hour server cap', () => {
    const t0 = 1_700_000_000_000;
    let session = createActiveWorkoutSession({
      idempotencyKey: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      title: 'Overlong Session',
      nowMs: t0,
    });
    session = addExerciseToSession(session, pushUp);
    const block = session.exercises[0];
    session = updateSetInExercise(session, block.id, block.sets[0].id, {
      reps: 10,
      completed: true,
    });
    session = pauseWorkoutSession(session, t0 + 1_200_000);

    // 4h 30m wall time -> must reject before freezing/submitting
    expect(() => buildCompleteWorkoutPayload(session, t0 + 16_200_000)).toThrow(
      '4 hours total duration',
    );
  });

  it('computes remaining rest seconds accurately from wall-clock end timestamp', () => {
    const t0 = 1_700_000_000_000;
    const restEndsAt = t0 + 90_000;

    expect(getRemainingRestSeconds(null, t0)).toBe(0);
    expect(getRemainingRestSeconds(restEndsAt, t0)).toBe(90);
    expect(getRemainingRestSeconds(restEndsAt, t0 + 45_200)).toBe(45);
    expect(getRemainingRestSeconds(restEndsAt, t0 + 90_000)).toBe(0);
    expect(getRemainingRestSeconds(restEndsAt, t0 + 120_000)).toBe(0);
  });
});
