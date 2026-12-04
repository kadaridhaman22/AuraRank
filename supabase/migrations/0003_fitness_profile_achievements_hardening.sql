-- AuraRank Incremental Migration 0003
-- Adds:
--   1. Fitness onboarding / training experience columns on profiles
--   2. Achievements & user_achievements tables + RLS
--   3. Streak freeze / missed-week evaluation (via Monday DATE tracking)
--   4. Character shard training & active quest initialization RPCs
--   5. Achievement evaluation & character focus_bonus inside complete_workout / evolve_character
--   6. Explicit REVOKE/GRANT EXECUTE hardening on all SECURITY DEFINER RPCs

-- 1. FITNESS PROFILE & STREAK WEEK DATE ON PROFILES
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS experience_level TEXT NOT NULL DEFAULT 'beginner'
    CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  ADD COLUMN IF NOT EXISTS primary_goal TEXT NOT NULL DEFAULT 'general_fitness'
    CHECK (primary_goal IN ('strength', 'hypertrophy', 'fat_loss', 'endurance', 'general_fitness')),
  ADD COLUMN IF NOT EXISTS training_environment TEXT NOT NULL DEFAULT 'gym'
    CHECK (training_environment IN ('gym', 'home', 'both')),
  ADD COLUMN IF NOT EXISTS height_cm NUMERIC(5,2)
    CHECK (height_cm BETWEEN 100 AND 250),
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_streak_week_start DATE;

-- 2. ACHIEVEMENTS & USER_ACHIEVEMENTS
CREATE TABLE IF NOT EXISTS public.achievements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              TEXT UNIQUE NOT NULL,
  title             TEXT NOT NULL,
  description       TEXT NOT NULL,
  category          TEXT NOT NULL CHECK (category IN ('consistency', 'volume', 'strength', 'character', 'milestone')),
  rule_type         TEXT NOT NULL CHECK (rule_type IN ('total_workouts', 'total_working_sets', 'streak_weeks', 'account_level', 'prs_hit', 'character_stage')),
  target_value      INT NOT NULL CHECK (target_value > 0),
  reward_account_xp INT NOT NULL DEFAULT 0 CHECK (reward_account_xp >= 0),
  reward_shards     INT NOT NULL DEFAULT 0 CHECK (reward_shards >= 0),
  badge_key         TEXT NOT NULL,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id  UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at      TIMESTAMPTZ,
  UNIQUE (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user
  ON public.user_achievements(user_id, unlocked_at DESC);

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "achievements_select_active" ON public.achievements;
CREATE POLICY "achievements_select_active" ON public.achievements
  FOR SELECT TO authenticated USING (is_active = TRUE);

DROP POLICY IF EXISTS "user_achievements_select_own" ON public.user_achievements;
CREATE POLICY "user_achievements_select_own" ON public.user_achievements
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

REVOKE INSERT, UPDATE, DELETE ON public.achievements FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_achievements FROM authenticated, anon;

-- 3. UPDATED PROFILE INITIALIZATION (BACKWARD-COMPATIBLE + FITNESS ONBOARDING)
DROP FUNCTION IF EXISTS public.initialize_profile(TEXT, TEXT, TEXT, INT);

CREATE OR REPLACE FUNCTION public.initialize_profile(
  p_username TEXT,
  p_starter_character_slug TEXT DEFAULT 'kairo-vanguard',
  p_timezone TEXT DEFAULT 'Asia/Kolkata',
  p_weekly_target INT DEFAULT 3,
  p_experience_level TEXT DEFAULT 'beginner',
  p_primary_goal TEXT DEFAULT 'general_fitness',
  p_training_environment TEXT DEFAULT 'gym',
  p_bodyweight_kg NUMERIC DEFAULT NULL,
  p_height_cm NUMERIC DEFAULT NULL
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

  INSERT INTO public.profiles (
    id, username, timezone, weekly_target,
    experience_level, primary_goal, training_environment,
    bodyweight_kg, height_cm, onboarding_completed_at
  )
  VALUES (
    v_uid,
    trim(p_username),
    COALESCE(NULLIF(trim(p_timezone), ''), 'Asia/Kolkata'),
    COALESCE(p_weekly_target, 3),
    COALESCE(p_experience_level, 'beginner'),
    COALESCE(p_primary_goal, 'general_fitness'),
    COALESCE(p_training_environment, 'gym'),
    p_bodyweight_kg,
    p_height_cm,
    now()
  );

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

-- 4. UPDATED SAFE PROFILE SETTINGS UPDATE
DROP FUNCTION IF EXISTS public.update_profile_settings(INT, NUMERIC, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.update_profile_settings(
  p_weekly_target INT DEFAULT NULL,
  p_bodyweight_kg NUMERIC DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_active_character_id UUID DEFAULT NULL,
  p_experience_level TEXT DEFAULT NULL,
  p_primary_goal TEXT DEFAULT NULL,
  p_training_environment TEXT DEFAULT NULL,
  p_height_cm NUMERIC DEFAULT NULL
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
    height_cm = COALESCE(p_height_cm, height_cm),
    experience_level = COALESCE(p_experience_level, experience_level),
    primary_goal = COALESCE(p_primary_goal, primary_goal),
    training_environment = COALESCE(p_training_environment, training_environment),
    timezone = COALESCE(p_timezone, timezone),
    timezone_updated_at = CASE WHEN p_timezone IS NOT NULL AND p_timezone <> timezone THEN now() ELSE timezone_updated_at END,
    active_character_id = COALESCE(p_active_character_id, active_character_id)
  WHERE id = v_uid;

  RETURN jsonb_build_object('status', 'updated');
END;
$$;

-- 5. SYNC ACTIVE QUESTS (ensures new users see daily/weekly quests before first workout)
CREATE OR REPLACE FUNCTION public.sync_active_quests()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tz TEXT;
  v_local_now TIMESTAMP;
  v_daily_key TEXT;
  v_weekly_key TEXT;
  v_result JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT timezone INTO v_tz FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not initialized';
  END IF;

  v_local_now := now() AT TIME ZONE v_tz;
  v_daily_key := to_char(v_local_now, 'YYYY-MM-DD');
  v_weekly_key := to_char(v_local_now, 'IYYY-"W"IW');

  INSERT INTO public.user_quests (user_id, quest_id, period_key, progress_value)
  SELECT
    v_uid,
    q.id,
    CASE WHEN q.cadence = 'daily' THEN v_daily_key ELSE v_weekly_key END,
    0
  FROM public.quests q
  WHERE q.is_active = TRUE
  ON CONFLICT (user_id, quest_id, period_key) DO NOTHING;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'user_quest_id', uq.id,
      'quest_id', q.id,
      'slug', q.slug,
      'cadence', q.cadence,
      'title', q.title,
      'description', q.description,
      'rule_type', q.rule_type,
      'target_value', q.target_value,
      'progress_value', uq.progress_value,
      'reward_account_xp', q.reward_account_xp,
      'reward_shards', q.reward_shards,
      'period_key', uq.period_key,
      'completed_at', uq.completed_at,
      'claimed_at', uq.claimed_at
    ) ORDER BY q.cadence, q.target_value
  ), '[]'::jsonb)
  INTO v_result
  FROM public.user_quests uq
  JOIN public.quests q ON q.id = uq.quest_id
  WHERE uq.user_id = v_uid
    AND q.is_active = TRUE
    AND uq.period_key IN (v_daily_key, v_weekly_key);

  RETURN v_result;
END;
$$;

-- 6. TRAIN OWNED CHARACTER WITH SHARDS (1 shard = 10 Char XP)
CREATE OR REPLACE FUNCTION public.train_character_with_shards(
  p_user_character_id UUID,
  p_shards INT,
  p_idempotency_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_uc public.user_characters%ROWTYPE;
  v_char_xp_gain INT;
  v_new_char_xp BIGINT;
  v_new_char_level INT;
  v_tx_key TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_shards IS NULL OR p_shards < 1 OR p_shards > 500 THEN
    RAISE EXCEPTION 'p_shards must be between 1 and 500';
  END IF;

  v_tx_key := 'shard_training:' || p_idempotency_key::TEXT;
  IF EXISTS (
    SELECT 1 FROM public.xp_transactions
    WHERE user_id = v_uid AND idempotency_key = v_tx_key
  ) THEN
    SELECT * INTO v_uc FROM public.user_characters WHERE id = p_user_character_id AND user_id = v_uid;
    RETURN jsonb_build_object(
      'status', 'idempotent_replay',
      'char_level', v_uc.char_level,
      'char_xp', v_uc.char_xp
    );
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not initialized';
  END IF;

  IF v_profile.training_shards < p_shards THEN
    RAISE EXCEPTION 'Insufficient training shards';
  END IF;

  SELECT * INTO v_uc
  FROM public.user_characters
  WHERE id = p_user_character_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Character not found';
  END IF;

  v_char_xp_gain := p_shards * 10;
  v_new_char_xp := v_uc.char_xp + v_char_xp_gain;
  v_new_char_level := v_uc.char_level;
  WHILE v_new_char_xp >= public.xp_required_for_level(v_new_char_level) LOOP
    v_new_char_xp := v_new_char_xp - public.xp_required_for_level(v_new_char_level);
    v_new_char_level := v_new_char_level + 1;
  END LOOP;

  UPDATE public.profiles
  SET training_shards = training_shards - p_shards
  WHERE id = v_uid;

  UPDATE public.user_characters
  SET char_xp = v_new_char_xp,
      char_level = v_new_char_level
  WHERE id = v_uc.id;

  INSERT INTO public.xp_transactions (
    user_id, user_character_id, source_type, source_id,
    account_xp_delta, char_xp_delta, shards_delta, idempotency_key
  )
  VALUES (
    v_uid, v_uc.id, 'shard_training', v_uc.id,
    0, v_char_xp_gain, -p_shards, v_tx_key
  );

  RETURN jsonb_build_object(
    'status', 'trained',
    'shards_spent', p_shards,
    'char_xp_gained', v_char_xp_gain,
    'char_xp', v_new_char_xp,
    'char_level', v_new_char_level,
    'remaining_shards', v_profile.training_shards - p_shards
  );
END;
$$;

-- 7. CLAIM UNLOCKED ACHIEVEMENT REWARD
CREATE OR REPLACE FUNCTION public.claim_achievement(p_user_achievement_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ua public.user_achievements%ROWTYPE;
  v_ach public.achievements%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_new_xp BIGINT;
  v_new_lvl INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  SELECT * INTO v_ua FROM public.user_achievements WHERE id = p_user_achievement_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Achievement not unlocked';
  END IF;

  IF v_ua.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'already_claimed');
  END IF;

  SELECT * INTO v_ach FROM public.achievements WHERE id = v_ua.achievement_id;

  v_new_xp := v_profile.account_xp + v_ach.reward_account_xp;
  v_new_lvl := v_profile.account_level;
  WHILE v_new_xp >= public.xp_required_for_level(v_new_lvl) LOOP
    v_new_xp := v_new_xp - public.xp_required_for_level(v_new_lvl);
    v_new_lvl := v_new_lvl + 1;
  END LOOP;

  UPDATE public.user_achievements SET claimed_at = now() WHERE id = v_ua.id;

  UPDATE public.profiles
  SET account_xp = v_new_xp,
      account_level = v_new_lvl,
      rank_tier = public.rank_tier_for_level(v_new_lvl),
      training_shards = training_shards + v_ach.reward_shards
  WHERE id = v_uid;

  INSERT INTO public.xp_transactions (
    user_id, source_type, source_id, account_xp_delta, shards_delta, idempotency_key
  )
  VALUES (
    v_uid, 'achievement', v_ua.id, v_ach.reward_account_xp, v_ach.reward_shards, 'achievement:' || v_ua.id::TEXT
  );

  RETURN jsonb_build_object(
    'status', 'claimed',
    'reward_account_xp', v_ach.reward_account_xp,
    'reward_shards', v_ach.reward_shards,
    'account_level', v_new_lvl,
    'rank_tier', public.rank_tier_for_level(v_new_lvl)
  );
END;
$$;

-- 8. UPGRADED complete_workout WITH STREAK FREEZE/RESET, FOCUS BONUS & ACHIEVEMENTS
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
    started_at, ended_at, user_character_id, xp_awarded, validation_status
  )
  VALUES (
    v_uid, p_idempotency_key, p_template_id, COALESCE(NULLIF(trim(p_title), ''), 'Workout'),
    p_started_at, p_ended_at, v_profile.active_character_id, 0, v_validation_status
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
  IF v_reward_eligible AND (v_duration_sec < 600 OR (v_working_sets < 4 AND v_cardio_seconds < 900)) THEN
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
        'working_sets', v_working_sets,
        'prs_hit', v_pr_count
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'completed',
    'workout_id', v_workout_id,
    'xp_awarded', v_final_xp,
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

-- 9. UPGRADED evolve_character TO ALSO UNLOCK character_stage ACHIEVEMENTS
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

  INSERT INTO public.user_achievements (user_id, achievement_id)
  SELECT v_uid, a.id
  FROM public.achievements a
  WHERE a.is_active = TRUE
    AND a.rule_type = 'character_stage'
    AND v_next_stage.stage_number >= a.target_value
  ON CONFLICT (user_id, achievement_id) DO NOTHING;

  RETURN jsonb_build_object(
    'status', 'evolved',
    'new_stage', v_next_stage.stage_number,
    'stage_title', v_next_stage.title,
    'asset_key', v_next_stage.asset_key
  );
END;
$$;

-- 10. EXPLICIT EXECUTE PRIVILEGE HARDENING (REVOKE FROM PUBLIC/ANON, GRANT TO AUTHENTICATED)
REVOKE ALL ON FUNCTION public.initialize_profile(TEXT, TEXT, TEXT, INT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.initialize_profile(TEXT, TEXT, TEXT, INT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) TO authenticated;

REVOKE ALL ON FUNCTION public.update_profile_settings(INT, NUMERIC, TEXT, UUID, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_profile_settings(INT, NUMERIC, TEXT, UUID, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;

REVOKE ALL ON FUNCTION public.complete_workout(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_workout(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_quest(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_quest(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.evolve_character(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evolve_character(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.sync_active_quests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_active_quests() TO authenticated;

REVOKE ALL ON FUNCTION public.train_character_with_shards(UUID, INT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.train_character_with_shards(UUID, INT, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_achievement(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_achievement(UUID) TO authenticated;
