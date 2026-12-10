-- AuraRank Additive Migration 0008
-- Adds athlete biometrics, gym split schedule, lift PRs, and strength ranking snapshot
-- to public.profiles with an owner-scoped SECURITY DEFINER save_strength_assessment RPC.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age INT CHECK (age BETWEEN 13 AND 99),
  ADD COLUMN IF NOT EXISTS gym_split_preset TEXT
    CHECK (gym_split_preset IN ('ppl', 'upper_lower', 'bro_split', 'full_body', 'custom')),
  ADD COLUMN IF NOT EXISTS split_schedule JSONB,
  ADD COLUMN IF NOT EXISTS lift_prs JSONB,
  ADD COLUMN IF NOT EXISTS strength_rank_tier TEXT
    CHECK (strength_rank_tier IN ('E', 'D', 'C', 'B', 'A', 'S')),
  ADD COLUMN IF NOT EXISTS strength_assessment JSONB;

CREATE OR REPLACE FUNCTION public.save_strength_assessment(
  p_experience_level TEXT,
  p_bodyweight_kg NUMERIC,
  p_age INT,
  p_gym_split_preset TEXT,
  p_split_schedule JSONB,
  p_lift_prs JSONB,
  p_strength_rank_tier TEXT,
  p_strength_assessment JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_experience_level NOT IN ('beginner', 'intermediate', 'advanced') THEN
    RAISE EXCEPTION 'Invalid experience level';
  END IF;

  IF p_bodyweight_kg IS NULL OR p_bodyweight_kg < 25 OR p_bodyweight_kg > 350 THEN
    RAISE EXCEPTION 'Bodyweight must be between 25 and 350 kg';
  END IF;

  IF p_age IS NULL OR p_age < 13 OR p_age > 99 THEN
    RAISE EXCEPTION 'Age must be between 13 and 99';
  END IF;

  IF p_gym_split_preset NOT IN ('ppl', 'upper_lower', 'bro_split', 'full_body', 'custom') THEN
    RAISE EXCEPTION 'Invalid gym split preset';
  END IF;

  IF p_strength_rank_tier NOT IN ('E', 'D', 'C', 'B', 'A', 'S') THEN
    RAISE EXCEPTION 'Invalid rank tier';
  END IF;

  IF p_split_schedule IS NOT NULL AND (
    jsonb_typeof(p_split_schedule) <> 'array'
    OR jsonb_array_length(p_split_schedule) <> 7
  ) THEN
    RAISE EXCEPTION 'Split schedule must be a 7-day JSON array';
  END IF;

  IF p_lift_prs IS NOT NULL AND jsonb_typeof(p_lift_prs) <> 'object' THEN
    RAISE EXCEPTION 'Lift PRs must be a JSON object';
  END IF;

  IF p_strength_assessment IS NOT NULL AND jsonb_typeof(p_strength_assessment) <> 'object' THEN
    RAISE EXCEPTION 'Strength assessment must be a JSON object';
  END IF;

  UPDATE public.profiles
  SET
    experience_level = p_experience_level,
    bodyweight_kg = p_bodyweight_kg,
    age = p_age,
    gym_split_preset = p_gym_split_preset,
    split_schedule = p_split_schedule,
    lift_prs = p_lift_prs,
    strength_rank_tier = p_strength_rank_tier,
    strength_assessment = p_strength_assessment
  WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  RETURN jsonb_build_object('status', 'saved', 'strength_rank_tier', p_strength_rank_tier);
END;
$$;

REVOKE ALL ON FUNCTION public.save_strength_assessment(TEXT, NUMERIC, INT, TEXT, JSONB, JSONB, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_strength_assessment(TEXT, NUMERIC, INT, TEXT, JSONB, JSONB, TEXT, JSONB) TO authenticated;
