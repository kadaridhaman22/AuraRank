-- AuraRank Backend Security & Progression Verification Suite
-- Run against a local Supabase Postgres instance inside a rolled-back transaction:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/01_security_and_progression.sql

BEGIN;

-- 1. Verify RLS is enabled on EVERY table in public schema
DO $$
DECLARE
  v_unprotected TEXT;
BEGIN
  SELECT string_agg(c.relname, ', ')
  INTO v_unprotected
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relrowsecurity = FALSE;

  IF v_unprotected IS NOT NULL THEN
    RAISE EXCEPTION 'Tables missing RLS: %', v_unprotected;
  END IF;
END;
$$;

-- 2. Create two mock auth users (User A and User B)
INSERT INTO auth.users (id, email, aud, role)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'hunter_a@aurarank.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'hunter_b@aurarank.test', 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- Switch session to authenticated User A
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

-- 3. Initialize Profile A + verify direct progression tampering is blocked
SELECT public.initialize_profile(
  'kairo_test', 'kairo-vanguard', 'Asia/Kolkata', 3,
  'beginner', 'strength', 'gym', 70.0, 175.0
);

DO $$
BEGIN
  BEGIN
    UPDATE public.profiles SET account_xp = 999999 WHERE id = auth.uid();
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated user updated account_xp directly';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected
  END;

  BEGIN
    INSERT INTO public.xp_transactions (user_id, source_type, source_id, account_xp_delta, idempotency_key)
    VALUES (auth.uid(), 'admin_adjustment', gen_random_uuid(), 50000, 'hack_1');
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated user inserted into xp_transactions directly';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected
  END;
END;
$$;

-- 4. Verify quests initialize before first workout
DO $$
DECLARE
  v_quests JSONB;
BEGIN
  v_quests := public.sync_active_quests();
  IF jsonb_array_length(v_quests) < 3 THEN
    RAISE EXCEPTION 'Expected >= 3 active quests synced, got %', jsonb_array_length(v_quests);
  END IF;
END;
$$;

-- 5. Verify complete_workout (valid bodyweight + gym sets, idempotency, overlap, unqualified)
DO $$
DECLARE
  v_ex_squat UUID;
  v_ex_pushup UUID;
  v_ex_plank UUID;
  v_key UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_res1 JSONB;
  v_res2 JSONB;
  v_res_short JSONB;
BEGIN
  SELECT id INTO v_ex_squat FROM public.exercises WHERE slug = 'barbell-squat';
  SELECT id INTO v_ex_pushup FROM public.exercises WHERE slug = 'push-up';
  SELECT id INTO v_ex_plank FROM public.exercises WHERE slug = 'plank';

  v_res1 := public.complete_workout(
    v_key,
    'Morning Foundation',
    now() - INTERVAL '45 minutes',
    now() - INTERVAL '5 minutes',
    NULL,
    jsonb_build_array(
      jsonb_build_object('exercise_id', v_ex_squat, 'reps', 10, 'weight_kg', 60),
      jsonb_build_object('exercise_id', v_ex_squat, 'reps', 10, 'weight_kg', 60),
      jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 15, 'weight_kg', 0),
      jsonb_build_object('exercise_id', v_ex_plank, 'duration_seconds', 45)
    )
  );

  IF (v_res1->>'status') <> 'completed' OR (v_res1->>'xp_awarded')::INT <= 0 THEN
    RAISE EXCEPTION 'Expected completed workout with positive XP, got %', v_res1;
  END IF;

  -- Idempotent replay must NOT grant duplicate XP
  v_res2 := public.complete_workout(
    v_key,
    'Morning Foundation',
    now() - INTERVAL '45 minutes',
    now() - INTERVAL '5 minutes',
    NULL,
    '[]'::jsonb
  );

  IF (v_res2->>'status') <> 'idempotent_replay' THEN
    RAISE EXCEPTION 'Expected idempotent_replay, got %', v_res2;
  END IF;

  -- Overlap must fail
  BEGIN
    PERFORM public.complete_workout(
      gen_random_uuid(),
      'Overlap Attempt',
      now() - INTERVAL '30 minutes',
      now() - INTERVAL '10 minutes',
      NULL,
      jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10))
    );
    RAISE EXCEPTION 'Expected overlap check to reject overlapping workout';
  EXCEPTION WHEN OTHERS THEN
    NULL; -- Expected
  END;

  -- Short workout (<10 min) logs with 0 XP (unqualified)
  v_res_short := public.complete_workout(
    gen_random_uuid(),
    'Quick Stretch',
    now() - INTERVAL '4 days 10 minutes',
    now() - INTERVAL '4 days 5 minutes',
    NULL,
    jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10))
  );

  IF (v_res_short->>'xp_awarded')::INT <> 0 THEN
    RAISE EXCEPTION 'Expected 0 XP for unqualified/old workout, got %', v_res_short;
  END IF;
END;
$$;

-- 6. Verify Cross-User Isolation (User B cannot view User A's profile or workouts)
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

DO $$
DECLARE
  v_other_profiles INT;
  v_other_workouts INT;
BEGIN
  SELECT COUNT(*) INTO v_other_profiles FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  SELECT COUNT(*) INTO v_other_workouts FROM public.workouts WHERE user_id = '11111111-1111-1111-1111-111111111111';

  IF v_other_profiles <> 0 OR v_other_workouts <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: User B read User A private rows';
  END IF;
END;
$$;

ROLLBACK;
