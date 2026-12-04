-- AuraRank MVP RPC Functions (Server-Authoritative Progression & Anti-Cheat)
-- All progression mutations run inside SECURITY DEFINER transactions
-- with locked search_path and auth.uid() enforcement.

-- 1. Pure Progression Math Helpers
CREATE OR REPLACE FUNCTION public.xp_required_for_level(p_level INT)
RETURNS BIGINT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT FLOOR(150 * POWER(GREATEST(p_level, 1), 1.4))::BIGINT;
$$;

CREATE OR REPLACE FUNCTION public.rank_tier_for_level(p_level INT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_level >= 50 THEN 'S'
    WHEN p_level >= 35 THEN 'A'
    WHEN p_level >= 22 THEN 'B'
    WHEN p_level >= 12 THEN 'C'
    WHEN p_level >= 5  THEN 'D'
    ELSE 'E'
  END;
$$;

-- 2. Initialize Profile + Starter Character (called once after first signup)
CREATE OR REPLACE FUNCTION public.initialize_profile(
  p_username TEXT,
  p_starter_character_slug TEXT DEFAULT 'kairo-vanguard',
  p_timezone TEXT DEFAULT 'Asia/Kolkata',
  p_weekly_target INT DEFAULT 3
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_char_id UUID;
  v_user_char_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    RETURN jsonb_build_object('status', 'already_initialized');
  END IF;

  SELECT id INTO v_char_id
  FROM public.characters
  WHERE slug = p_starter_character_slug
    AND is_active = TRUE
    AND (unlock_rule->>'type') = 'starter'
  LIMIT 1;

  IF v_char_id IS NULL THEN
    RAISE EXCEPTION 'Invalid starter character: %', p_starter_character_slug;
  END IF;

  INSERT INTO public.profiles (id, username, timezone, weekly_target)
  VALUES (v_uid, trim(p_username), COALESCE(NULLIF(trim(p_timezone), ''), 'Asia/Kolkata'), p_weekly_target);

  INSERT INTO public.user_characters (user_id, character_id)
  VALUES (v_uid, v_char_id)
  RETURNING id INTO v_user_char_id;

  UPDATE public.profiles
  SET active_character_id = v_user_char_id
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'status', 'initialized',
    'active_character_id', v_user_char_id
  );
END;
$$;

-- 3. Safe Profile Settings Update (never touches XP, level, or shadow flags)
CREATE OR REPLACE FUNCTION public.update_profile_settings(
  p_weekly_target INT DEFAULT NULL,
  p_bodyweight_kg NUMERIC DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_active_character_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF p_timezone IS NOT NULL AND p_timezone <> v_profile.timezone THEN
    IF v_profile.timezone_updated_at > now() - INTERVAL '30 days' THEN
      RAISE EXCEPTION 'Timezone can only be changed once every 30 days';
    END IF;
  END IF;

  IF p_active_character_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.user_characters
      WHERE id = p_active_character_id AND user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'Character not owned by user';
    END IF;
  END IF;

  UPDATE public.profiles
  SET
    weekly_target = COALESCE(p_weekly_target, weekly_target),
    bodyweight_kg = COALESCE(p_bodyweight_kg, bodyweight_kg),
    timezone = COALESCE(p_timezone, timezone),
    timezone_updated_at = CASE WHEN p_timezone IS NOT NULL AND p_timezone <> timezone THEN now() ELSE timezone_updated_at END,
    active_character_id = COALESCE(p_active_character_id, active_character_id)
  WHERE id = v_uid;

  RETURN jsonb_build_object('status', 'updated');
END;
$$;

-- 4. Atomic Workout Completion & Anti-Cheat Reward Engine
CREATE OR REPLACE FUNCTION public.complete_workout(
  p_idempotency_key UUID,
  p_title TEXT,
  p_started_at TIMESTAMPTZ,
  p_ended_at TIMESTAMPTZ,
  p_template_id UUID DEFAULT NULL,
  p_sets JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_existing_workout public.workouts%ROWTYPE;
  v_workout_id UUID;
  v_duration_sec INT;
  v_set_count INT;
  v_working_sets INT := 0;
  v_cardio_seconds INT := 0;
  v_pr_count INT := 0;
  v_validation_status TEXT := 'valid';
  v_reward_eligible BOOLEAN := TRUE;
  v_recent_rewarded_count INT := 0;
  v_last_rewarded_end TIMESTAMPTZ;
  v_today_workout_xp INT := 0;
  v_base_xp INT := 0;
  v_set_xp INT := 0;
  v_pr_xp INT := 0;
  v_streak_mult NUMERIC := 1.0;
  v_raw_xp INT := 0;
  v_final_xp INT := 0;
  v_local_now TIMESTAMP;
  v_daily_key TEXT;
  v_weekly_key TEXT;
  v_weekly_workouts_done INT := 0;
  v_new_account_xp BIGINT;
  v_new_account_level INT;
  v_new_rank_tier TEXT;
  v_user_char public.user_characters%ROWTYPE;
  v_new_char_xp BIGINT := 0;
  v_new_char_level INT := 1;
  v_set_item JSONB;
  v_idx INT := 0;
  v_ex_id UUID;
  v_ex_verified BOOLEAN;
  v_reps INT;
  v_weight NUMERIC(6,2);
  v_set_dur INT;
  v_is_warmup BOOLEAN;
  v_new_e1rm NUMERIC;
  v_prev_best_e1rm NUMERIC;
  v_is_pr BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Lock profile row to serialize concurrent submissions by same user
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not initialized';
  END IF;

  -- Idempotency check: return cached result on safe network retries
  SELECT * INTO v_existing_workout
  FROM public.workouts
  WHERE user_id = v_uid AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'idempotent_replay',
      'workout_id', v_existing_workout.id,
      'xp_awarded', v_existing_workout.xp_awarded,
      'validation_status', v_existing_workout.validation_status,
      'account_level', v_profile.account_level,
      'rank_tier', v_profile.rank_tier
    );
  END IF;

  -- Structural & temporal bounds
  IF p_ended_at <= p_started_at THEN
    RAISE EXCEPTION 'ended_at must be after started_at';
  END IF;

  IF p_ended_at > now() + INTERVAL '5 minutes' THEN
    RAISE EXCEPTION 'Cannot submit future-dated workouts';
  END IF;

  v_duration_sec := EXTRACT(EPOCH FROM (p_ended_at - p_started_at))::INT;
  IF v_duration_sec < 60 OR v_duration_sec > 14400 THEN
    RAISE EXCEPTION 'Workout duration must be between 1 minute and 4 hours';
  END IF;

  IF jsonb_typeof(p_sets) <> 'array' THEN
    RAISE EXCEPTION 'p_sets must be a JSON array';
  END IF;

  v_set_count := jsonb_array_length(p_sets);
  IF v_set_count > 60 THEN
    RAISE EXCEPTION 'Maximum 60 sets per workout';
  END IF;

  -- Reject overlapping workout windows
  IF EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.user_id = v_uid
      AND tstzrange(w.started_at, w.ended_at, '[]') && tstzrange(p_started_at, p_ended_at, '[]')
  ) THEN
    RAISE EXCEPTION 'Workout overlaps an existing logged session';
  END IF;

  -- Evaluate reward eligibility (history can still be saved if unqualified)
  IF p_started_at < now() - INTERVAL '48 hours' THEN
    v_reward_eligible := FALSE;
    v_validation_status := 'unqualified';
  END IF;

  SELECT COUNT(*), MAX(ended_at)
  INTO v_recent_rewarded_count, v_last_rewarded_end
  FROM public.workouts
  WHERE user_id = v_uid
    AND xp_awarded > 0
    AND ended_at >= now() - INTERVAL '24 hours';

  IF v_reward_eligible AND v_recent_rewarded_count >= 2 THEN
    v_reward_eligible := FALSE;
    v_validation_status := 'capped';
  END IF;

  IF v_reward_eligible AND v_last_rewarded_end IS NOT NULL
     AND p_started_at < v_last_rewarded_end + INTERVAL '90 minutes' THEN
    v_reward_eligible := FALSE;
    v_validation_status := 'capped';
  END IF;

  -- Insert workout shell first (xp_awarded finalized below)
  INSERT INTO public.workouts (
    user_id, idempotency_key, template_id, title,
    started_at, ended_at, user_character_id, xp_awarded, validation_status
  )
  VALUES (
    v_uid, p_idempotency_key, p_template_id, COALESCE(NULLIF(trim(p_title), ''), 'Workout'),
    p_started_at, p_ended_at, v_profile.active_character_id, 0, v_validation_status
  )
  RETURNING id INTO v_workout_id;

  -- Process and validate sets
  FOR v_set_item IN SELECT * FROM jsonb_array_elements(p_sets)
  LOOP
    v_idx := v_idx + 1;
    v_ex_id := (v_set_item->>'exercise_id')::UUID;
    v_reps := (v_set_item->>'reps')::INT;
    v_weight := COALESCE((v_set_item->>'weight_kg')::NUMERIC(6,2), 0);
    v_set_dur := (v_set_item->>'duration_seconds')::INT;
    v_is_warmup := COALESCE((v_set_item->>'is_warmup')::BOOLEAN, FALSE);

    SELECT is_verified INTO v_ex_verified
    FROM public.exercises
    WHERE id = v_ex_id AND (created_by IS NULL OR created_by = v_uid);

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid or inaccessible exercise_id at set %', v_idx;
    END IF;

    v_is_pr := FALSE;
    IF NOT v_is_warmup THEN
      IF v_reps IS NOT NULL THEN
        v_working_sets := v_working_sets + 1;
      END IF;
      IF v_set_dur IS NOT NULL THEN
        v_cardio_seconds := v_cardio_seconds + v_set_dur;
        IF v_reps IS NULL THEN
          v_working_sets := v_working_sets + 1;
        END IF;
      END IF;

      -- Detect PR on verified rep-based exercises
      IF v_ex_verified AND v_reps IS NOT NULL AND v_reps > 0 THEN
        v_new_e1rm := CASE
          WHEN v_weight > 0 THEN v_weight * (1.0 + v_reps::NUMERIC / 30.0)
          ELSE v_reps::NUMERIC
        END;

        SELECT MAX(
          CASE
            WHEN ws.weight_kg > 0 THEN ws.weight_kg * (1.0 + ws.reps::NUMERIC / 30.0)
            ELSE ws.reps::NUMERIC
          END
        )
        INTO v_prev_best_e1rm
        FROM public.workout_sets ws
        WHERE ws.user_id = v_uid
          AND ws.workout_id <> v_workout_id
          AND ws.exercise_id = v_ex_id
          AND ws.is_warmup = FALSE
          AND ws.reps IS NOT NULL;

        IF v_prev_best_e1rm IS NOT NULL AND v_new_e1rm > v_prev_best_e1rm THEN
          v_is_pr := TRUE;
          v_pr_count := v_pr_count + 1;
        END IF;
      END IF;
    END IF;

    INSERT INTO public.workout_sets (
      workout_id, user_id, exercise_id, set_order,
      reps, weight_kg, duration_seconds, is_warmup, is_pr
    )
    VALUES (
      v_workout_id, v_uid, v_ex_id, v_idx,
      v_reps, v_weight, v_set_dur, v_is_warmup, v_is_pr
    );
  END LOOP;

  -- Minimum effort qualification: >= 10 min AND (>= 4 working sets OR >= 15 min timed work)
  IF v_reward_eligible AND (v_duration_sec < 600 OR (v_working_sets < 4 AND v_cardio_seconds < 900)) THEN
    v_reward_eligible := FALSE;
    v_validation_status := 'unqualified';
  END IF;

  -- Compute balanced XP
  IF v_reward_eligible THEN
    v_base_xp := 100;
    v_set_xp := (LEAST(v_working_sets, 12) * 10)
              + (GREATEST(LEAST(v_working_sets, 20) - 12, 0) * 5);
    v_pr_xp := LEAST(v_pr_count, 2) * 25;
    v_streak_mult := LEAST(1.0 + (v_profile.current_streak_weeks * 0.05), 1.30);

    v_raw_xp := FLOOR((v_base_xp + v_set_xp + v_pr_xp) * v_streak_mult)::INT;

    -- Enforce daily 600 Workout XP cap in user's timezone
    v_local_now := now() AT TIME ZONE v_profile.timezone;
    SELECT COALESCE(SUM(xp_awarded), 0)
    INTO v_today_workout_xp
    FROM public.workouts
    WHERE user_id = v_uid
      AND (ended_at AT TIME ZONE v_profile.timezone)::DATE = v_local_now::DATE;

    v_final_xp := LEAST(v_raw_xp, GREATEST(600 - v_today_workout_xp, 0));
    IF v_final_xp < v_raw_xp THEN
      v_validation_status := 'capped';
    END IF;
  END IF;

  -- Update finalized workout XP
  UPDATE public.workouts
  SET xp_awarded = v_final_xp,
      validation_status = v_validation_status
  WHERE id = v_workout_id;

  -- Compute local daily/weekly period keys for quests & streak
  v_local_now := now() AT TIME ZONE v_profile.timezone;
  v_daily_key := to_char(v_local_now, 'YYYY-MM-DD');
  v_weekly_key := to_char(v_local_now, 'IYYY-"W"IW');

  -- Update Account XP & Level
  v_new_account_xp := v_profile.account_xp + v_final_xp;
  v_new_account_level := v_profile.account_level;
  WHILE v_new_account_xp >= public.xp_required_for_level(v_new_account_level) LOOP
    v_new_account_xp := v_new_account_xp - public.xp_required_for_level(v_new_account_level);
    v_new_account_level := v_new_account_level + 1;
  END LOOP;
  v_new_rank_tier := public.rank_tier_for_level(v_new_account_level);

  -- Update weekly consistency streak when user hits weekly_target for the current ISO week
  IF v_reward_eligible THEN
    SELECT COUNT(*) INTO v_weekly_workouts_done
    FROM public.workouts
    WHERE user_id = v_uid
      AND xp_awarded > 0
      AND to_char(ended_at AT TIME ZONE v_profile.timezone, 'IYYY-"W"IW') = v_weekly_key;

    IF v_weekly_workouts_done >= v_profile.weekly_target
       AND (v_profile.last_streak_week IS DISTINCT FROM v_weekly_key) THEN
      UPDATE public.profiles
      SET current_streak_weeks = current_streak_weeks + 1,
          last_streak_week = v_weekly_key
      WHERE id = v_uid;
    END IF;
  END IF;

  UPDATE public.profiles
  SET account_xp = v_new_account_xp,
      account_level = v_new_account_level,
      rank_tier = v_new_rank_tier
  WHERE id = v_uid;

  -- Update Equipped Character XP & Level
  IF v_profile.active_character_id IS NOT NULL AND v_final_xp > 0 THEN
    SELECT * INTO v_user_char
    FROM public.user_characters
    WHERE id = v_profile.active_character_id AND user_id = v_uid
    FOR UPDATE;

    IF FOUND THEN
      v_new_char_xp := v_user_char.char_xp + v_final_xp;
      v_new_char_level := v_user_char.char_level;
      WHILE v_new_char_xp >= public.xp_required_for_level(v_new_char_level) LOOP
        v_new_char_xp := v_new_char_xp - public.xp_required_for_level(v_new_char_level);
        v_new_char_level := v_new_char_level + 1;
      END LOOP;

      UPDATE public.user_characters
      SET char_xp = v_new_char_xp,
          char_level = v_new_char_level,
          workouts_completed = workouts_completed + 1
      WHERE id = v_user_char.id;
    END IF;
  END IF;

  -- Update Daily & Weekly Quest Progress
  IF v_reward_eligible THEN
    INSERT INTO public.user_quests (user_id, quest_id, period_key, progress_value, completed_at)
    SELECT
      v_uid,
      q.id,
      CASE WHEN q.cadence = 'daily' THEN v_daily_key ELSE v_weekly_key END,
      CASE q.rule_type
        WHEN 'complete_workouts' THEN 1
        WHEN 'working_sets' THEN v_working_sets
        WHEN 'cardio_minutes' THEN FLOOR(v_cardio_seconds / 60.0)::INT
        ELSE 0
      END,
      CASE WHEN (
        CASE q.rule_type
          WHEN 'complete_workouts' THEN 1
          WHEN 'working_sets' THEN v_working_sets
          WHEN 'cardio_minutes' THEN FLOOR(v_cardio_seconds / 60.0)::INT
          ELSE 0
        END
      ) >= q.target_value THEN now() ELSE NULL END
    FROM public.quests q
    WHERE q.is_active = TRUE
    ON CONFLICT (user_id, quest_id, period_key) DO UPDATE
    SET progress_value = public.user_quests.progress_value + EXCLUDED.progress_value,
        completed_at = COALESCE(
          public.user_quests.completed_at,
          CASE WHEN public.user_quests.progress_value + EXCLUDED.progress_value >= (
            SELECT target_value FROM public.quests WHERE id = public.user_quests.quest_id
          ) THEN now() ELSE NULL END
        );
  END IF;

  -- Append Immutable XP Audit Ledger Row
  IF v_final_xp > 0 THEN
    INSERT INTO public.xp_transactions (
      user_id, user_character_id, source_type, source_id,
      account_xp_delta, char_xp_delta, idempotency_key, metadata
    )
    VALUES (
      v_uid, v_profile.active_character_id, 'workout', v_workout_id,
      v_final_xp,
      CASE WHEN v_profile.active_character_id IS NOT NULL THEN v_final_xp ELSE 0 END,
      'workout:' || p_idempotency_key::TEXT,
      jsonb_build_object(
        'base_xp', v_base_xp,
        'set_xp', v_set_xp,
        'pr_xp', v_pr_xp,
        'streak_mult', v_streak_mult,
        'working_sets', v_working_sets,
        'prs_hit', v_pr_count
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'completed',
    'workout_id', v_workout_id,
    'xp_awarded', v_final_xp,
    'validation_status', v_validation_status,
    'account_xp', v_new_account_xp,
    'account_level', v_new_account_level,
    'rank_tier', v_new_rank_tier,
    'char_level', v_new_char_level,
    'prs_hit', v_pr_count
  );
END;
$$;

-- 5. Claim Completed Quest Reward
CREATE OR REPLACE FUNCTION public.claim_quest(p_user_quest_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_uq public.user_quests%ROWTYPE;
  v_q public.quests%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_new_xp BIGINT;
  v_new_lvl INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  SELECT * INTO v_uq FROM public.user_quests WHERE id = p_user_quest_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quest progress not found';
  END IF;

  IF v_uq.completed_at IS NULL THEN
    RAISE EXCEPTION 'Quest not yet completed';
  END IF;

  IF v_uq.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'already_claimed');
  END IF;

  SELECT * INTO v_q FROM public.quests WHERE id = v_uq.quest_id;

  v_new_xp := v_profile.account_xp + v_q.reward_account_xp;
  v_new_lvl := v_profile.account_level;
  WHILE v_new_xp >= public.xp_required_for_level(v_new_lvl) LOOP
    v_new_xp := v_new_xp - public.xp_required_for_level(v_new_lvl);
    v_new_lvl := v_new_lvl + 1;
  END LOOP;

  UPDATE public.user_quests SET claimed_at = now() WHERE id = v_uq.id;

  UPDATE public.profiles
  SET account_xp = v_new_xp,
      account_level = v_new_lvl,
      rank_tier = public.rank_tier_for_level(v_new_lvl),
      training_shards = training_shards + v_q.reward_shards
  WHERE id = v_uid;

  INSERT INTO public.xp_transactions (
    user_id, source_type, source_id, account_xp_delta, shards_delta, idempotency_key
  )
  VALUES (
    v_uid, 'quest', v_uq.id, v_q.reward_account_xp, v_q.reward_shards, 'quest:' || v_uq.id::TEXT
  );

  RETURN jsonb_build_object(
    'status', 'claimed',
    'reward_account_xp', v_q.reward_account_xp,
    'reward_shards', v_q.reward_shards,
    'account_level', v_new_lvl,
    'rank_tier', public.rank_tier_for_level(v_new_lvl)
  );
END;
$$;

-- 6. Evolve Character (requires Character Level + Workouts Completed + Training Shards)
CREATE OR REPLACE FUNCTION public.evolve_character(p_user_character_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_uc public.user_characters%ROWTYPE;
  v_next_stage public.character_evolution_stages%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  SELECT * INTO v_uc FROM public.user_characters WHERE id = p_user_character_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Character not found';
  END IF;

  SELECT * INTO v_next_stage
  FROM public.character_evolution_stages
  WHERE character_id = v_uc.character_id
    AND stage_number = v_uc.current_stage + 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Character is already at maximum evolution stage';
  END IF;

  IF v_uc.char_level < v_next_stage.min_char_level THEN
    RAISE EXCEPTION 'Requires character level %', v_next_stage.min_char_level;
  END IF;

  IF v_uc.workouts_completed < v_next_stage.min_workouts_with THEN
    RAISE EXCEPTION 'Requires % workouts completed with this character', v_next_stage.min_workouts_with;
  END IF;

  IF v_profile.training_shards < v_next_stage.required_shards THEN
    RAISE EXCEPTION 'Requires % training shards', v_next_stage.required_shards;
  END IF;

  UPDATE public.profiles
  SET training_shards = training_shards - v_next_stage.required_shards
  WHERE id = v_uid;

  UPDATE public.user_characters
  SET current_stage = v_next_stage.stage_number
  WHERE id = v_uc.id;

  RETURN jsonb_build_object(
    'status', 'evolved',
    'new_stage', v_next_stage.stage_number,
    'stage_title', v_next_stage.title,
    'asset_key', v_next_stage.asset_key
  );
END;
$$;
