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
DECLARE
  v_rejected BOOLEAN;
BEGIN
  v_rejected := FALSE;
  BEGIN
    UPDATE public.profiles SET account_xp = 999999 WHERE id = auth.uid();
  EXCEPTION WHEN insufficient_privilege THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated user updated account_xp directly';
  END IF;

  v_rejected := FALSE;
  BEGIN
    INSERT INTO public.xp_transactions (user_id, source_type, source_id, account_xp_delta, idempotency_key)
    VALUES (auth.uid(), 'admin_adjustment', gen_random_uuid(), 50000, 'hack_1');
  EXCEPTION WHEN insufficient_privilege THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated user inserted into xp_transactions directly';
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

-- 5. Verify complete_workout (valid timing, idempotency, overlap, AR001-AR003, active <600 unqualified)
DO $$
DECLARE
  v_ex_squat UUID;
  v_ex_pushup UUID;
  v_ex_plank UUID;
  v_key UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_res1 JSONB;
  v_res2 JSONB;
  v_res_short_active JSONB;
  v_tpl_count INT;
  v_rejected BOOLEAN;
  v_err_msg TEXT;
  v_err_state TEXT;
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
    ),
    1800,
    600
  );

  IF (v_res1->>'status') <> 'completed'
     OR (v_res1->>'xp_awarded')::INT <= 0
     OR (v_res1->>'active_seconds')::INT <> 1800
     OR (v_res1->>'paused_seconds')::INT <> 600 THEN
    RAISE EXCEPTION 'Expected completed workout with positive XP and split timing, got %', v_res1;
  END IF;

  -- Idempotent replay must NOT grant duplicate XP
  v_res2 := public.complete_workout(
    v_key,
    'Morning Foundation',
    now() - INTERVAL '45 minutes',
    now() - INTERVAL '5 minutes',
    NULL,
    '[]'::jsonb,
    1800,
    600
  );

  IF (v_res2->>'status') <> 'idempotent_replay' THEN
    RAISE EXCEPTION 'Expected idempotent_replay, got %', v_res2;
  END IF;

  -- Overlap must fail specifically due to overlap (no inner RAISE inside BEGIN block)
  v_rejected := FALSE;
  v_err_msg := NULL;
  BEGIN
    PERFORM public.complete_workout(
      gen_random_uuid(),
      'Overlap Attempt',
      now() - INTERVAL '30 minutes',
      now() - INTERVAL '10 minutes',
      NULL,
      jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10)),
      1200,
      0
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
    v_err_msg := SQLERRM;
    v_err_state := SQLSTATE;
  END;
  IF NOT v_rejected OR v_err_msg NOT ILIKE '%overlaps%' THEN
    RAISE EXCEPTION 'Expected overlap rejection, got rejected=% msg=% state=%', v_rejected, v_err_msg, v_err_state;
  END IF;

  -- AR001: active_seconds below 60 must raise SQLSTATE AR001
  v_rejected := FALSE;
  BEGIN
    PERFORM public.complete_workout(
      gen_random_uuid(),
      'AR001 Check',
      now() - INTERVAL '3 hours 10 minutes',
      now() - INTERVAL '3 hours',
      NULL,
      jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10)),
      45,
      555
    );
  EXCEPTION WHEN SQLSTATE 'AR001' THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected AR001 for active_seconds < 60';
  END IF;

  -- AR002: negative paused_seconds (and missing paired value) must raise SQLSTATE AR002
  v_rejected := FALSE;
  BEGIN
    PERFORM public.complete_workout(
      gen_random_uuid(),
      'AR002 Check',
      now() - INTERVAL '3 hours 10 minutes',
      now() - INTERVAL '3 hours',
      NULL,
      jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10)),
      600,
      -5
    );
  EXCEPTION WHEN SQLSTATE 'AR002' THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected AR002 for negative paused_seconds';
  END IF;

  -- AR003: active + paused differing from wall-clock duration by >1s must raise SQLSTATE AR003
  v_rejected := FALSE;
  BEGIN
    PERFORM public.complete_workout(
      gen_random_uuid(),
      'AR003 Check',
      now() - INTERVAL '3 hours 10 minutes',
      now() - INTERVAL '3 hours',
      NULL,
      jsonb_build_array(jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10)),
      500,
      50
    );
  EXCEPTION WHEN SQLSTATE 'AR003' THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected AR003 for mismatched active + paused duration';
  END IF;

  -- Recent workout within 48h with >= 15 min wall time but < 10 min active (300s active + 600s paused)
  -- must be logged as unqualified with 0 XP purely due to active_seconds < 600
  v_res_short_active := public.complete_workout(
    gen_random_uuid(),
    'Paused Heavy Session',
    now() - INTERVAL '3 hours 15 minutes',
    now() - INTERVAL '3 hours',
    NULL,
    jsonb_build_array(
      jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 15),
      jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 15),
      jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 15),
      jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 15)
    ),
    300,
    600
  );

  IF (v_res_short_active->>'xp_awarded')::INT <> 0
     OR (v_res_short_active->>'validation_status') <> 'unqualified' THEN
    RAISE EXCEPTION 'Expected unqualified 0 XP when active_seconds < 600, got %', v_res_short_active;
  END IF;

  -- Atomic custom routine creation: invalid second exercise must fail with exact reason and roll back template row
  v_rejected := FALSE;
  v_err_msg := NULL;
  BEGIN
    PERFORM public.create_custom_workout_template(
      'Should Rollback',
      'Atomic test',
      'gym',
      'beginner',
      jsonb_build_array(
        jsonb_build_object('exercise_id', v_ex_pushup, 'target_sets', 3, 'target_reps_min', 10, 'rest_seconds', 60),
        jsonb_build_object('exercise_id', '99999999-9999-4999-8999-999999999999', 'target_sets', 3, 'target_reps_min', 10, 'rest_seconds', 60)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
    v_err_msg := SQLERRM;
  END;
  IF NOT v_rejected OR v_err_msg NOT ILIKE '%Invalid or inaccessible exercise_id%' THEN
    RAISE EXCEPTION 'Expected invalid exercise_id failure, got rejected=% msg=%', v_rejected, v_err_msg;
  END IF;
  SELECT COUNT(*) INTO v_tpl_count
  FROM public.workout_templates
  WHERE user_id = auth.uid() AND title = 'Should Rollback';
  IF v_tpl_count <> 0 THEN
    RAISE EXCEPTION 'ATOMICITY FAILURE: orphan workout_templates row remained (%)', v_tpl_count;
  END IF;

  -- Atomic custom routine creation + update + rollback check (migration 0009)
  DECLARE
    v_created_tpl JSONB;
    v_created_tpl_id UUID;
    v_updated_tpl JSONB;
    v_saved_title TEXT;
    v_saved_ex_count INT;
  BEGIN
    v_created_tpl := public.create_custom_workout_template(
      'Custom Push Alpha',
      'Initial routine',
      'gym',
      'beginner',
      jsonb_build_array(
        jsonb_build_object('exercise_id', v_ex_pushup, 'target_sets', 3, 'target_reps_min', 10, 'rest_seconds', 60)
      )
    );
    v_created_tpl_id := (v_created_tpl->>'id')::UUID;

    v_updated_tpl := public.update_custom_workout_template(
      v_created_tpl_id,
      'Custom Push Beta',
      'Updated routine',
      'home',
      'intermediate',
      jsonb_build_array(
        jsonb_build_object('exercise_id', v_ex_squat, 'target_sets', 4, 'target_reps_min', 8, 'rest_seconds', 90),
        jsonb_build_object('exercise_id', v_ex_plank, 'target_sets', 2, 'target_duration_seconds', 45, 'rest_seconds', 60)
      )
    );
    IF (v_updated_tpl->>'title') <> 'Custom Push Beta' THEN
      RAISE EXCEPTION 'Expected updated routine title Custom Push Beta, got %', v_updated_tpl;
    END IF;

    -- Invalid second exercise on update must roll back title & exercise list atomically
    v_rejected := FALSE;
    BEGIN
      PERFORM public.update_custom_workout_template(
        v_created_tpl_id,
        'Should Not Persist',
        'Bad update',
        'gym',
        'advanced',
        jsonb_build_array(
          jsonb_build_object('exercise_id', v_ex_pushup, 'target_sets', 3, 'target_reps_min', 12, 'rest_seconds', 60),
          jsonb_build_object('exercise_id', '99999999-9999-4999-8999-999999999999', 'target_sets', 3, 'target_reps_min', 10, 'rest_seconds', 60)
        )
      );
    EXCEPTION WHEN OTHERS THEN
      v_rejected := TRUE;
    END;
    IF NOT v_rejected THEN
      RAISE EXCEPTION 'Expected invalid exercise_id failure on update_custom_workout_template';
    END IF;

    SELECT title INTO v_saved_title FROM public.workout_templates WHERE id = v_created_tpl_id;
    SELECT COUNT(*) INTO v_saved_ex_count FROM public.workout_template_exercises WHERE template_id = v_created_tpl_id;
    IF v_saved_title <> 'Custom Push Beta' OR v_saved_ex_count <> 2 THEN
      RAISE EXCEPTION 'ATOMICITY FAILURE on update_custom_workout_template: title=% ex_count=%', v_saved_title, v_saved_ex_count;
    END IF;
  END;

  -- Character progression guard: level-1 companion cannot evolve prematurely
  v_rejected := FALSE;
  v_err_msg := NULL;
  BEGIN
    PERFORM public.evolve_character((SELECT active_character_id FROM public.profiles WHERE id = auth.uid()));
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
    v_err_msg := SQLERRM;
  END;
  IF NOT v_rejected OR v_err_msg NOT ILIKE '%Requires character level%' THEN
    RAISE EXCEPTION 'Expected evolve_character level guard, got rejected=% msg=%', v_rejected, v_err_msg;
  END IF;
END;
$$;

-- 5b. Verify expanded 10-character starter roster (migration 0004) & strength ranking RPC (migration 0008)
DO $$
DECLARE
  v_starter_count INT;
  v_stage_count INT;
  v_rank_res JSONB;
  v_saved_tier TEXT;
  v_saved_age INT;
  v_rejected BOOLEAN;
BEGIN
  SELECT COUNT(*) INTO v_starter_count
  FROM public.characters
  WHERE is_active = TRUE AND (unlock_rule->>'type') = 'starter';

  IF v_starter_count < 10 THEN
    RAISE EXCEPTION 'Expected >= 10 active starter characters, got %', v_starter_count;
  END IF;

  SELECT COUNT(*) INTO v_stage_count
  FROM public.character_evolution_stages ces
  JOIN public.characters c ON c.id = ces.character_id
  WHERE c.is_active = TRUE AND (c.unlock_rule->>'type') = 'starter';

  IF v_stage_count < 30 THEN
    RAISE EXCEPTION 'Expected >= 30 evolution stages for starter roster, got %', v_stage_count;
  END IF;

  -- Direct column update on strength_rank_tier must remain blocked
  v_rejected := FALSE;
  BEGIN
    UPDATE public.profiles SET strength_rank_tier = 'S' WHERE id = auth.uid();
  EXCEPTION WHEN insufficient_privilege THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated user updated strength_rank_tier directly';
  END IF;

  -- Invalid strength assessment inputs must fail
  v_rejected := FALSE;
  BEGIN
    PERFORM public.save_strength_assessment(
      'beginner', 70.0, 10, 'ppl', '[]'::jsonb, '{}'::jsonb, 'C', '{}'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected save_strength_assessment to reject underage input';
  END IF;

  v_rejected := FALSE;
  BEGIN
    PERFORM public.save_strength_assessment(
      'beginner', 70.0, 22, 'ppl', '[{"day":"mon","focus":"Push"}]'::jsonb, '{}'::jsonb, 'C', '{}'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected save_strength_assessment to reject non-7-day split schedule';
  END IF;

  -- Valid strength assessment RPC call must persist
  v_rank_res := public.save_strength_assessment(
    'intermediate',
    74.5,
    24,
    'ppl',
    '[
      {"day":"mon","focus":"Push"},{"day":"tue","focus":"Pull"},{"day":"wed","focus":"Legs"},
      {"day":"thu","focus":"Push"},{"day":"fri","focus":"Pull"},{"day":"sat","focus":"Legs"},
      {"day":"sun","focus":"Rest"}
    ]'::jsonb,
    '{"chest":{"weightKg":90,"reps":5}}'::jsonb,
    'B',
    '{"calibratedRankTier":"B"}'::jsonb
  );

  SELECT strength_rank_tier, age INTO v_saved_tier, v_saved_age
  FROM public.profiles WHERE id = auth.uid();

  IF (v_rank_res->>'status') <> 'saved' OR v_saved_tier <> 'B' OR v_saved_age <> 24 THEN
    RAISE EXCEPTION 'Unexpected save_strength_assessment result: % tier=% age=%', v_rank_res, v_saved_tier, v_saved_age;
  END IF;
END;
$$;

-- 6. Verify Cross-User Isolation & expanded starter onboarding (User B cannot view User A's profile or workouts)
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

DO $$
DECLARE
  v_other_profiles INT;
  v_other_workouts INT;
  v_user_b_init JSONB;
BEGIN
  SELECT COUNT(*) INTO v_other_profiles FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  SELECT COUNT(*) INTO v_other_workouts FROM public.workouts WHERE user_id = '11111111-1111-1111-1111-111111111111';

  IF v_other_profiles <> 0 OR v_other_workouts <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: User B read User A private rows';
  END IF;

  v_user_b_init := public.initialize_profile(
    'elara_test', 'elara-moonblade', 'Asia/Kolkata', 4,
    'intermediate', 'hypertrophy', 'gym', 62.0, 168.0
  );
  IF (v_user_b_init->>'status') <> 'initialized' THEN
    RAISE EXCEPTION 'Expected expanded starter character onboarding to succeed, got %', v_user_b_init;
  END IF;

  -- User B cannot update User A's custom workout template via update_custom_workout_template
  DECLARE
    v_user_a_tpl_id UUID;
    v_ex_pushup UUID;
    v_rejected BOOLEAN := FALSE;
  BEGIN
    SELECT id INTO v_ex_pushup FROM public.exercises WHERE slug = 'push-up';
    -- Temporarily read User A's custom template ID isn't visible under RLS, so look up official template to ensure official routines cannot be modified
    SELECT id INTO v_user_a_tpl_id FROM public.workout_templates WHERE is_official = TRUE LIMIT 1;
    BEGIN
      PERFORM public.update_custom_workout_template(
        v_user_a_tpl_id,
        'Hijacked Official',
        'Nope',
        'gym',
        'beginner',
        jsonb_build_array(
          jsonb_build_object('exercise_id', v_ex_pushup, 'target_sets', 3, 'target_reps_min', 10, 'rest_seconds', 60)
        )
      );
    EXCEPTION WHEN OTHERS THEN
      v_rejected := TRUE;
    END;
    IF NOT v_rejected THEN
      RAISE EXCEPTION 'SECURITY FAILURE: update_custom_workout_template modified official routine';
    END IF;
  END;

  -- 7. Verify migrations 0010 & 0011: all 10 Stage 1 unlocks, rebalanced stages, focus-split quests, and 0-XP char_level
  DECLARE
    v_owned_count INT;
    v_ensure_res JSONB;
    v_bad_stage_count INT;
    v_quests_b JSONB;
    v_ex_squat UUID;
    v_ex_pushup UUID;
    v_ex_plank UUID;
    v_w_res1 JSONB;
    v_w_res2 JSONB;
    v_strength_progress INT;
    v_bw_progress INT;
    v_cardio_progress INT;
    v_active_char_level INT;
  BEGIN
    SELECT COUNT(*) INTO v_owned_count
    FROM public.user_characters
    WHERE user_id = auth.uid() AND current_stage = 1;

    IF v_owned_count <> 10 THEN
      RAISE EXCEPTION 'Expected initialize_profile to unlock all 10 Stage 1 starters, got %', v_owned_count;
    END IF;

    v_ensure_res := public.ensure_starter_characters();
    IF (v_ensure_res->>'status') <> 'ok' OR (v_ensure_res->>'unlocked_count')::INT <> 0 THEN
      RAISE EXCEPTION 'Expected idempotent ensure_starter_characters ok/0, got %', v_ensure_res;
    END IF;

    SELECT COUNT(*) INTO v_bad_stage_count
    FROM public.character_evolution_stages
    WHERE (stage_number = 2 AND (min_char_level <> 5 OR min_workouts_with <> 6 OR required_shards <> 75))
       OR (stage_number = 3 AND (min_char_level <> 35 OR min_workouts_with <> 60 OR required_shards <> 800));

    IF v_bad_stage_count <> 0 THEN
      RAISE EXCEPTION 'Expected rebalanced stage 2/3 thresholds from migration 0011, found % mismatched rows', v_bad_stage_count;
    END IF;

    v_quests_b := public.sync_active_quests();
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_quests_b) elem
      WHERE elem->>'slug' = 'focus-strength-daily-sets' AND elem->>'focus_category' = 'strength'
    ) THEN
      RAISE EXCEPTION 'Expected focus-strength-daily-sets in sync_active_quests output, got %', v_quests_b;
    END IF;

    SELECT id INTO v_ex_squat FROM public.exercises WHERE slug = 'barbell-squat';
    SELECT id INTO v_ex_pushup FROM public.exercises WHERE slug = 'push-up';
    SELECT id INTO v_ex_plank FROM public.exercises WHERE slug = 'plank';

    v_w_res1 := public.complete_workout(
      gen_random_uuid(),
      'Focus Quest Split Check',
      now() - INTERVAL '25 minutes',
      now() - INTERVAL '10 minutes',
      NULL,
      jsonb_build_array(
        jsonb_build_object('exercise_id', v_ex_squat, 'reps', 8, 'weight_kg', 60),
        jsonb_build_object('exercise_id', v_ex_squat, 'reps', 8, 'weight_kg', 60),
        jsonb_build_object('exercise_id', v_ex_squat, 'reps', 8, 'weight_kg', 60),
        jsonb_build_object('exercise_id', v_ex_squat, 'reps', 8, 'weight_kg', 60),
        jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 12, 'weight_kg', 0),
        jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 12, 'weight_kg', 0),
        jsonb_build_object('exercise_id', v_ex_plank, 'duration_seconds', 60)
      ),
      900,
      0
    );

    SELECT uq.progress_value INTO v_strength_progress
    FROM public.user_quests uq
    JOIN public.quests q ON q.id = uq.quest_id
    WHERE uq.user_id = auth.uid() AND q.slug = 'focus-strength-daily-sets'
    ORDER BY uq.period_key DESC LIMIT 1;

    SELECT uq.progress_value INTO v_bw_progress
    FROM public.user_quests uq
    JOIN public.quests q ON q.id = uq.quest_id
    WHERE uq.user_id = auth.uid() AND q.slug = 'focus-bodyweight-daily-sets'
    ORDER BY uq.period_key DESC LIMIT 1;

    SELECT uq.progress_value INTO v_cardio_progress
    FROM public.user_quests uq
    JOIN public.quests q ON q.id = uq.quest_id
    WHERE uq.user_id = auth.uid() AND q.slug = 'focus-cardio-daily-min'
    ORDER BY uq.period_key DESC LIMIT 1;

    IF v_strength_progress <> 4 OR v_bw_progress <> 3 OR v_cardio_progress <> 0 THEN
      RAISE EXCEPTION 'Unexpected focus quest progress: strength=% bw=% cardio=%',
        v_strength_progress, v_bw_progress, v_cardio_progress;
    END IF;

    SELECT uc.char_level INTO v_active_char_level
    FROM public.profiles p
    JOIN public.user_characters uc ON uc.id = p.active_character_id
    WHERE p.id = auth.uid();

    -- Unqualified 0-XP session must preserve accurate char_level in response
    v_w_res2 := public.complete_workout(
      gen_random_uuid(),
      'Short Unqualified Session',
      now() - INTERVAL '45 minutes',
      now() - INTERVAL '40 minutes',
      NULL,
      jsonb_build_array(
        jsonb_build_object('exercise_id', v_ex_pushup, 'reps', 10)
      ),
      300,
      0
    );

    IF (v_w_res2->>'xp_awarded')::INT <> 0
       OR (v_w_res2->>'char_level')::INT <> v_active_char_level THEN
      RAISE EXCEPTION 'Expected unqualified 0-XP workout to preserve char_level %, got %',
        v_active_char_level, v_w_res2;
    END IF;
  END;
END;
$$;

ROLLBACK;
