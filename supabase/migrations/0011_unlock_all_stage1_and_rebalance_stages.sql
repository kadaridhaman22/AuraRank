-- AuraRank Incremental Migration 0011
--   1. Rebalances character evolution stages so:
--        - Stage 1 (Standard): Unlocked for all 10 characters
--        - Stage 2 (Motivating Gym Milestone): Lv 5, 6 workouts, 75 shards
--        - Stage 3 (Elite Gym Mastery - Very Tough): Lv 35, 60 workouts, 800 shards
--   2. Unlocks all 10 starter characters at Stage 1 for existing and new users
--   3. Adds ensure_starter_characters() RPC so clients can sync Stage 1 unlocks safely

UPDATE public.character_evolution_stages
SET
  min_char_level = 5,
  min_workouts_with = 6,
  required_shards = 75
WHERE stage_number = 2;

UPDATE public.character_evolution_stages
SET
  min_char_level = 35,
  min_workouts_with = 60,
  required_shards = 800
WHERE stage_number = 3;

-- Backfill all 10 starter characters at Stage 1 for every existing profile
INSERT INTO public.user_characters (user_id, character_id)
SELECT p.id, c.id
FROM public.profiles p
CROSS JOIN public.characters c
WHERE c.is_active = TRUE
  AND (c.unlock_rule->>'type') = 'starter'
ON CONFLICT (user_id, character_id) DO NOTHING;

-- Update initialize_profile so new accounts unlock all 10 Stage 1 characters automatically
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

  -- Unlock all active starter characters at Stage 1
  INSERT INTO public.user_characters (user_id, character_id)
  SELECT v_uid, c.id
  FROM public.characters c
  WHERE c.is_active = TRUE
    AND (c.unlock_rule->>'type') = 'starter'
  ON CONFLICT (user_id, character_id) DO NOTHING;

  SELECT id INTO v_user_char_id
  FROM public.user_characters
  WHERE user_id = v_uid AND character_id = v_char_id
  LIMIT 1;

  UPDATE public.profiles
  SET active_character_id = v_user_char_id
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'status', 'initialized',
    'active_character_id', v_user_char_id
  );
END;
$$;

-- Safe RPC callable on Companions open to unlock any missing Stage 1 starter characters
CREATE OR REPLACE FUNCTION public.ensure_starter_characters()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_inserted INT := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    RAISE EXCEPTION 'Profile not initialized';
  END IF;

  WITH inserted AS (
    INSERT INTO public.user_characters (user_id, character_id)
    SELECT v_uid, c.id
    FROM public.characters c
    WHERE c.is_active = TRUE
      AND (c.unlock_rule->>'type') = 'starter'
    ON CONFLICT (user_id, character_id) DO NOTHING
    RETURNING id
  )
  SELECT COUNT(*) INTO v_inserted FROM inserted;

  RETURN jsonb_build_object('status', 'ok', 'unlocked_count', v_inserted);
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_starter_characters() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_starter_characters() TO authenticated;
