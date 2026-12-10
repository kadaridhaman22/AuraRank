-- AuraRank Additive Migration 0009
-- Creates an atomic SECURITY DEFINER RPC for updating custom workout templates
-- so header updates and exercise replacements succeed or roll back in one transaction,
-- enforcing ownership, non-official status, and exercise accessibility.

CREATE OR REPLACE FUNCTION public.update_custom_workout_template(
  p_template_id UUID,
  p_title TEXT,
  p_description TEXT DEFAULT '',
  p_environment TEXT DEFAULT 'gym',
  p_difficulty TEXT DEFAULT 'beginner',
  p_exercises JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_title TEXT := trim(COALESCE(p_title, ''));
  v_description TEXT := trim(COALESCE(p_description, ''));
  v_template public.workout_templates%ROWTYPE;
  v_ex_count INT;
  v_item JSONB;
  v_idx INT := 0;
  v_ex_id UUID;
  v_target_sets INT;
  v_reps_min INT;
  v_reps_max INT;
  v_dur_sec INT;
  v_rest_sec INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_template_id IS NULL THEN
    RAISE EXCEPTION 'Template ID is required';
  END IF;

  SELECT * INTO v_template
  FROM public.workout_templates
  WHERE id = p_template_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Routine not found';
  END IF;

  IF v_template.is_official OR v_template.user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Cannot modify official or another user''s routine';
  END IF;

  IF char_length(v_title) < 2 OR char_length(v_title) > 80 THEN
    RAISE EXCEPTION 'Routine title must be between 2 and 80 characters';
  END IF;

  IF p_environment NOT IN ('gym', 'home', 'any') THEN
    RAISE EXCEPTION 'Invalid routine environment';
  END IF;

  IF p_difficulty NOT IN ('beginner', 'intermediate', 'advanced') THEN
    RAISE EXCEPTION 'Invalid routine difficulty';
  END IF;

  IF jsonb_typeof(p_exercises) <> 'array' THEN
    RAISE EXCEPTION 'p_exercises must be a JSON array';
  END IF;

  v_ex_count := jsonb_array_length(p_exercises);
  IF v_ex_count < 1 OR v_ex_count > 50 THEN
    RAISE EXCEPTION 'Custom routines must include between 1 and 50 exercises';
  END IF;

  UPDATE public.workout_templates
  SET
    title = v_title,
    description = v_description,
    environment = p_environment,
    difficulty = p_difficulty
  WHERE id = p_template_id
  RETURNING * INTO v_template;

  DELETE FROM public.workout_template_exercises
  WHERE template_id = p_template_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_exercises)
  LOOP
    v_idx := v_idx + 1;
    v_ex_id := (v_item->>'exercise_id')::UUID;
    v_target_sets := COALESCE((v_item->>'target_sets')::INT, 3);
    v_reps_min := (v_item->>'target_reps_min')::INT;
    v_reps_max := COALESCE((v_item->>'target_reps_max')::INT, v_reps_min);
    v_dur_sec := (v_item->>'target_duration_seconds')::INT;
    v_rest_sec := COALESCE((v_item->>'rest_seconds')::INT, 90);

    IF v_ex_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.exercises
      WHERE id = v_ex_id AND (created_by IS NULL OR created_by = v_uid)
    ) THEN
      RAISE EXCEPTION 'Invalid or inaccessible exercise_id at position %', v_idx;
    END IF;

    IF v_reps_min IS NULL AND v_dur_sec IS NULL THEN
      RAISE EXCEPTION 'Exercise at position % must define target reps or duration', v_idx;
    END IF;

    INSERT INTO public.workout_template_exercises (
      template_id, exercise_id, sort_order,
      target_sets, target_reps_min, target_reps_max,
      target_duration_seconds, rest_seconds
    )
    VALUES (
      p_template_id, v_ex_id, v_idx,
      v_target_sets, v_reps_min, v_reps_max,
      v_dur_sec, v_rest_sec
    );
  END LOOP;

  RETURN to_jsonb(v_template);
END;
$$;

REVOKE ALL ON FUNCTION public.update_custom_workout_template(UUID, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_custom_workout_template(UUID, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
