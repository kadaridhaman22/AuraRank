-- Migration 0005: track active and paused workout time separately.
-- AR001: active_seconds must be within 60..14400.
-- AR002: paused_seconds must be present with active time and nonnegative.
-- AR003: active + paused must match wall-clock duration within one second.

ALTER TABLE public.workouts
  ADD COLUMN active_seconds INT,
  ADD COLUMN paused_seconds INT;

UPDATE public.workouts
SET active_seconds = duration_seconds,
    paused_seconds = 0;

ALTER TABLE public.workouts
  ALTER COLUMN active_seconds SET NOT NULL,
  ALTER COLUMN paused_seconds SET NOT NULL,
  ADD CONSTRAINT workouts_active_seconds_check CHECK (active_seconds BETWEEN 60 AND 14400),
  ADD CONSTRAINT workouts_paused_seconds_check CHECK (paused_seconds >= 0),
  ADD CONSTRAINT workouts_timing_reconciles_check CHECK (ABS((active_seconds + paused_seconds) - duration_seconds) <= 1);

DROP FUNCTION public.complete_workout(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, JSONB);
-- 8. UPGRADED complete_workout WITH STREAK FREEZE/RESET, FOCUS BONUS & ACHIEVEMENTS
CREATE OR REPLACE FUNCTION public.complete_workout(
  p_idempotency_key UUID,
  p_title TEXT,
  p_started_at TIMESTAMPTZ,
  p_ended_at TIMESTAMPTZ,
  p_template_id UUID DEFAULT NULL,
  p_sets JSONB DEFAULT '[]'::jsonb,
  p_active_seconds INT DEFAULT NULL,
  p_paused_seconds INT DEFAULT NULL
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
  v_active_sec INT;
  v_paused_sec INT;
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
  v_char_xp_gain INT := 0;
  v_focus_cat TEXT;
  v_focus_pct INT := 0;
  v_matched_focus_cat BOOLEAN := FALSE;
  v_local_now TIMESTAMP;
  v_daily_key TEXT;
  v_weekly_key TEXT;
  v_curr_week_start DATE;
  v_weeks_gap INT := 0;
  v_streak_weeks INT;
  v_streak_freezes INT;
  v_last_streak_week TEXT;
  v_last_streak_week_start DATE;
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
  v_ex_category TEXT;
  v_reps INT;
  v_weight NUMERIC(6,2);
  v_set_dur INT;
  v_is_warmup BOOLEAN;
  v_new_e1rm NUMERIC;
  v_prev_best_e1rm NUMERIC;
  v_is_pr BOOLEAN;
  v_total_workouts INT := 0;
  v_total_working_sets INT := 0;
  v_total_prs INT := 0;
  v_unlocked_achievements JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not initialized';
  END IF;

  -- Idempotent replay guard
  SELECT * INTO v_existing_workout
  FROM public.workouts
  WHERE user_id = v_uid AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'idempotent_replay',
      'workout_id', v_existing_workout.id,
      'xp_awarded', v_existing_workout.xp_awarded,
      'active_seconds', v_existing_workout.active_seconds,
      'paused_seconds', v_existing_workout.paused_seconds,
      'validation_status', v_existing_workout.validation_status,
      'account_level', v_profile.account_level,
      'rank_tier', v_profile.rank_tier,
      'streak_weeks', v_profile.current_streak_weeks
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

  IF p_active_seconds IS NULL AND p_paused_seconds IS NULL THEN
    -- Backward-compatible callers without split timing use wall time as active time.
    v_active_sec := v_duration_sec;
    v_paused_sec := 0;
  ELSIF p_active_seconds IS NULL OR p_paused_seconds IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'AR002', MESSAGE = 'AR002: active and paused seconds must be supplied together';
  ELSE
    v_active_sec := p_active_seconds;
    v_paused_sec := p_paused_seconds;
  END IF;

  IF v_active_sec < 60 OR v_active_sec > 14400 THEN
    RAISE EXCEPTION USING ERRCODE = 'AR001', MESSAGE = 'AR001: active seconds must be between 60 and 14400';
  END IF;
  IF v_paused_sec < 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'AR002', MESSAGE = 'AR002: paused seconds cannot be negative';
  END IF;
  IF ABS((v_active_sec + v_paused_sec) - v_duration_sec) > 1 THEN
    RAISE EXCEPTION USING ERRCODE = 'AR003', MESSAGE = 'AR003: active and paused seconds must match wall duration within 1 second';
  END IF;

  IF jsonb_typeof(p_sets) <> 'array' THEN
    RAISE EXCEPTION 'p_sets must be a JSON array';
  END IF;

  v_set_count := jsonb_array_length(p_sets);
  IF v_set_count > 60 THEN
    RAISE EXCEPTION 'Maximum 60 sets per workout';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.user_id = v_uid
      AND tstzrange(w.started_at, w.ended_at, '[]') && tstzrange(p_started_at, p_ended_at, '[]')
  ) THEN
    RAISE EXCEPTION 'Workout overlaps an existing logged session';
  END IF;

  -- Evaluate missed weeks / streak freezes BEFORE calculating streak multiplier
  v_local_now := now() AT TIME ZONE v_profile.timezone;
  v_daily_key := to_char(v_local_now, 'YYYY-MM-DD');
  v_weekly_key := to_char(v_local_now, 'IYYY-"W"IW');
  v_curr_week_start := date_trunc('week', v_local_now)::DATE;

  v_streak_weeks := v_profile.current_streak_weeks;
  v_streak_freezes := v_profile.streak_freezes;
  v_last_streak_week := v_profile.last_streak_week;
  v_last_streak_week_start := v_profile.last_streak_week_start;

  IF v_last_streak_week_start IS NOT NULL AND v_streak_weeks > 0 THEN
    v_weeks_gap := (v_curr_week_start - v_last_streak_week_start) / 7;
    IF v_weeks_gap = 2 THEN
      IF v_streak_freezes > 0 THEN
        v_streak_freezes := v_streak_freezes - 1;
        v_last_streak_week_start := v_curr_week_start - 7;
      ELSE
        v_streak_weeks := 0;
      END IF;
    ELSIF v_weeks_gap > 2 THEN
      v_streak_weeks := 0;
    END IF;
  END IF;

  -- Reward eligibility checks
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

  -- Load active character focus bonus metadata (if any)
  IF v_profile.active_character_id IS NOT NULL THEN
    SELECT c.focus_bonus->>'category', LEAST(COALESCE((c.focus_bonus->>'char_xp_bonus_pct')::INT, 0), 25)
    INTO v_focus_cat, v_focus_pct
    FROM public.user_characters uc
    JOIN public.characters c ON c.id = uc.character_id
    WHERE uc.id = v_profile.active_character_id AND uc.user_id = v_uid;
  END IF;

  INSERT INTO public.workouts (
    user_id, idempotency_key, template_id, title,
    started_at, ended_at, active_seconds, paused_seconds, user_character_id, xp_awarded, validation_status
  )
  VALUES (
    v_uid, p_idempotency_key, p_template_id, COALESCE(NULLIF(trim(p_title), ''), 'Workout'),
    p_started_at, p_ended_at, v_active_sec, v_paused_sec, v_profile.active_character_id, 0, v_validation_status
  )
  RETURNING id INTO v_workout_id;

  -- Validate & persist sets
  FOR v_set_item IN SELECT * FROM jsonb_array_elements(p_sets)
  LOOP
    v_idx := v_idx + 1;
    v_ex_id := (v_set_item->>'exercise_id')::UUID;
    v_reps := (v_set_item->>'reps')::INT;
    v_weight := COALESCE((v_set_item->>'weight_kg')::NUMERIC(6,2), 0);
    v_set_dur := (v_set_item->>'duration_seconds')::INT;
    v_is_warmup := COALESCE((v_set_item->>'is_warmup')::BOOLEAN, FALSE);

    SELECT is_verified, category INTO v_ex_verified, v_ex_category
    FROM public.exercises
    WHERE id = v_ex_id AND (created_by IS NULL OR created_by = v_uid);

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid or inaccessible exercise_id at set %', v_idx;
    END IF;

    v_is_pr := FALSE;
    IF NOT v_is_warmup THEN
      IF v_focus_cat IS NOT NULL AND v_ex_category = v_focus_cat THEN
        v_matched_focus_cat := TRUE;
      END IF;

      IF v_reps IS NOT NULL THEN
        v_working_sets := v_working_sets + 1;
      END IF;
      IF v_set_dur IS NOT NULL THEN
        v_cardio_seconds := v_cardio_seconds + v_set_dur;
        IF v_reps IS NULL THEN
          v_working_sets := v_working_sets + 1;
        END IF;
      END IF;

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

  -- Effort threshold check
  IF v_reward_eligible AND (v_active_sec < 600 OR (v_working_sets < 4 AND v_cardio_seconds < 900)) THEN
    v_reward_eligible := FALSE;
    v_validation_status := 'unqualified';
  END IF;

  -- Compute balanced Account XP
  IF v_reward_eligible THEN
    v_base_xp := 100;
    v_set_xp := (LEAST(v_working_sets, 12) * 10)
              + (GREATEST(LEAST(v_working_sets, 20) - 12, 0) * 5);
    v_pr_xp := LEAST(v_pr_count, 2) * 25;
    v_streak_mult := LEAST(1.0 + (v_streak_weeks * 0.05), 1.30);
    v_raw_xp := FLOOR((v_base_xp + v_set_xp + v_pr_xp) * v_streak_mult)::INT;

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

  UPDATE public.workouts
  SET xp_awarded = v_final_xp,
      validation_status = v_validation_status
  WHERE id = v_workout_id;

  -- Update Account XP & Level
  v_new_account_xp := v_profile.account_xp + v_final_xp;
  v_new_account_level := v_profile.account_level;
  WHILE v_new_account_xp >= public.xp_required_for_level(v_new_account_level) LOOP
    v_new_account_xp := v_new_account_xp - public.xp_required_for_level(v_new_account_level);
    v_new_account_level := v_new_account_level + 1;
  END LOOP;
  v_new_rank_tier := public.rank_tier_for_level(v_new_account_level);

  -- Increment streak if weekly_target met for current ISO week
  IF v_reward_eligible AND v_final_xp > 0 THEN
    SELECT COUNT(*) INTO v_weekly_workouts_done
    FROM public.workouts
    WHERE user_id = v_uid
      AND xp_awarded > 0
      AND to_char(ended_at AT TIME ZONE v_profile.timezone, 'IYYY-"W"IW') = v_weekly_key;

    IF v_weekly_workouts_done >= v_profile.weekly_target
       AND (v_last_streak_week_start IS DISTINCT FROM v_curr_week_start) THEN
      v_streak_weeks := v_streak_weeks + 1;
      v_last_streak_week := v_weekly_key;
      v_last_streak_week_start := v_curr_week_start;
    END IF;
  END IF;

  UPDATE public.profiles
  SET account_xp = v_new_account_xp,
      account_level = v_new_account_level,
      rank_tier = v_new_rank_tier,
      current_streak_weeks = v_streak_weeks,
      streak_freezes = v_streak_freezes,
      last_streak_week = v_last_streak_week,
      last_streak_week_start = v_last_streak_week_start
  WHERE id = v_uid;

  -- Update Equipped Character XP (with non-P2W PvE focus bonus)
  IF v_profile.active_character_id IS NOT NULL AND v_final_xp > 0 THEN
    SELECT * INTO v_user_char
    FROM public.user_characters
    WHERE id = v_profile.active_character_id AND user_id = v_uid
    FOR UPDATE;

    IF FOUND THEN
      v_char_xp_gain := CASE
        WHEN v_matched_focus_cat AND v_focus_pct > 0
          THEN FLOOR(v_final_xp * (1.0 + v_focus_pct / 100.0))::INT
        ELSE v_final_xp
      END;

      v_new_char_xp := v_user_char.char_xp + v_char_xp_gain;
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
  IF v_reward_eligible AND v_final_xp > 0 THEN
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

  -- Evaluate & Unlock Achievements
  IF v_reward_eligible AND v_final_xp > 0 THEN
    SELECT COUNT(*) INTO v_total_workouts
    FROM public.workouts WHERE user_id = v_uid AND xp_awarded > 0;

    SELECT
      COUNT(*) FILTER (WHERE ws.is_warmup = FALSE),
      COUNT(*) FILTER (WHERE ws.is_pr = TRUE)
    INTO v_total_working_sets, v_total_prs
    FROM public.workout_sets ws
    WHERE ws.user_id = v_uid;

    WITH newly_unlocked AS (
      INSERT INTO public.user_achievements (user_id, achievement_id)
      SELECT v_uid, a.id
      FROM public.achievements a
      WHERE a.is_active = TRUE
        AND (
          (a.rule_type = 'total_workouts' AND v_total_workouts >= a.target_value) OR
          (a.rule_type = 'total_working_sets' AND v_total_working_sets >= a.target_value) OR
          (a.rule_type = 'streak_weeks' AND v_streak_weeks >= a.target_value) OR
          (a.rule_type = 'account_level' AND v_new_account_level >= a.target_value) OR
          (a.rule_type = 'prs_hit' AND v_total_prs >= a.target_value)
        )
      ON CONFLICT (user_id, achievement_id) DO NOTHING
      RETURNING achievement_id
    )
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'achievement_id', a.id,
        'slug', a.slug,
        'title', a.title,
        'reward_account_xp', a.reward_account_xp,
        'reward_shards', a.reward_shards
      )
    ), '[]'::jsonb)
    INTO v_unlocked_achievements
    FROM newly_unlocked nu
    JOIN public.achievements a ON a.id = nu.achievement_id;
  END IF;

  -- Append Immutable XP Ledger Row
  IF v_final_xp > 0 THEN
    INSERT INTO public.xp_transactions (
      user_id, user_character_id, source_type, source_id,
      account_xp_delta, char_xp_delta, idempotency_key, metadata
    )
    VALUES (
      v_uid, v_profile.active_character_id, 'workout', v_workout_id,
      v_final_xp,
      v_char_xp_gain,
      'workout:' || p_idempotency_key::TEXT,
      jsonb_build_object(
        'base_xp', v_base_xp,
        'set_xp', v_set_xp,
        'pr_xp', v_pr_xp,
        'streak_mult', v_streak_mult,
        'focus_bonus_applied', v_matched_focus_cat,
        'active_seconds', v_active_sec,
        'paused_seconds', v_paused_sec,
        'working_sets', v_working_sets,
        'prs_hit', v_pr_count
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'completed',
    'workout_id', v_workout_id,
    'xp_awarded', v_final_xp,
    'active_seconds', v_active_sec,
    'paused_seconds', v_paused_sec,
    'char_xp_gained', v_char_xp_gain,
    'validation_status', v_validation_status,
    'account_xp', v_new_account_xp,
    'account_level', v_new_account_level,
    'rank_tier', v_new_rank_tier,
    'char_level', v_new_char_level,
    'prs_hit', v_pr_count,
    'streak_weeks', v_streak_weeks,
    'achievements_unlocked', v_unlocked_achievements
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_workout(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, JSONB, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_workout(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, JSONB, INT, INT) TO authenticated;