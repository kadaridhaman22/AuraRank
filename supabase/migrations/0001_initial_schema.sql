-- AuraRank MVP Initial Schema (PostgreSQL / Supabase)
-- Security model:
--   - RLS enabled on every public table.
--   - Progression tables are READ-ONLY to authenticated clients;
--     all mutations happen through validated SECURITY DEFINER RPCs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES (1:1 with auth.users)
CREATE TABLE public.profiles (
  id                    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username              TEXT UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 3 AND 24 AND username ~ '^[a-zA-Z0-9_]+$'),
  timezone              TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  timezone_updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  account_xp            BIGINT NOT NULL DEFAULT 0 CHECK (account_xp >= 0),
  account_level         INT NOT NULL DEFAULT 1 CHECK (account_level >= 1),
  rank_tier             TEXT NOT NULL DEFAULT 'E' CHECK (rank_tier IN ('E', 'D', 'C', 'B', 'A', 'S')),
  training_shards       INT NOT NULL DEFAULT 0 CHECK (training_shards >= 0),
  active_character_id   UUID, -- FK linked to user_characters(id) below
  weekly_target         INT NOT NULL DEFAULT 3 CHECK (weekly_target BETWEEN 1 AND 7),
  current_streak_weeks  INT NOT NULL DEFAULT 0 CHECK (current_streak_weeks >= 0),
  last_streak_week      TEXT, -- ISO week e.g. '2026-W49'
  streak_freezes        INT NOT NULL DEFAULT 1 CHECK (streak_freezes BETWEEN 0 AND 3),
  bodyweight_kg         NUMERIC(5,2) CHECK (bodyweight_kg BETWEEN 25 AND 350), -- Strictly private
  is_shadow_flagged     BOOLEAN NOT NULL DEFAULT FALSE, -- Excluded from public leagues if flagged
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. CHARACTERS (Catalog)
CREATE TABLE public.characters (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  archetype     TEXT NOT NULL CHECK (archetype IN ('vanguard', 'striker', 'sage')),
  rarity        TEXT NOT NULL CHECK (rarity IN ('common', 'rare', 'epic', 'legendary')),
  lore          TEXT NOT NULL,
  focus_bonus   JSONB NOT NULL DEFAULT '{}'::jsonb, -- Non-P2W PvE flavor bonus only
  unlock_rule   JSONB NOT NULL DEFAULT '{"type":"starter"}'::jsonb,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. CHARACTER EVOLUTION STAGES (1:N with characters)
CREATE TABLE public.character_evolution_stages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id      UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  stage_number      INT NOT NULL CHECK (stage_number BETWEEN 1 AND 5),
  title             TEXT NOT NULL,
  min_char_level    INT NOT NULL CHECK (min_char_level >= 1),
  min_workouts_with INT NOT NULL DEFAULT 0 CHECK (min_workouts_with >= 0),
  required_shards   INT NOT NULL DEFAULT 0 CHECK (required_shards >= 0),
  asset_key         TEXT NOT NULL, -- Maps to locally bundled WebP in MVP
  remote_asset_url  TEXT,          -- Optional CDN URL for V1.5+ expansion packs
  UNIQUE (character_id, stage_number)
);

-- 4. USER_CHARACTERS (Player inventory & per-character progression)
CREATE TABLE public.user_characters (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  character_id        UUID NOT NULL REFERENCES public.characters(id) ON DELETE RESTRICT,
  char_xp             BIGINT NOT NULL DEFAULT 0 CHECK (char_xp >= 0),
  char_level          INT NOT NULL DEFAULT 1 CHECK (char_level >= 1),
  current_stage       INT NOT NULL DEFAULT 1 CHECK (current_stage >= 1),
  workouts_completed  INT NOT NULL DEFAULT 0 CHECK (workouts_completed >= 0),
  unlocked_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, character_id)
);

ALTER TABLE public.profiles
  ADD CONSTRAINT fk_profiles_active_character
  FOREIGN KEY (active_character_id) REFERENCES public.user_characters(id) ON DELETE SET NULL;

-- 5. EXERCISES (Official catalog + user custom exercises)
CREATE TABLE public.exercises (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by      UUID REFERENCES public.profiles(id) ON DELETE CASCADE, -- NULL = official catalog
  slug            TEXT UNIQUE,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  category        TEXT NOT NULL CHECK (category IN ('strength', 'bodyweight', 'cardio', 'mobility')),
  primary_muscle  TEXT NOT NULL,
  equipment       TEXT NOT NULL,
  is_verified     BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6. WORKOUT TEMPLATES (Official Gym/Home programs + user custom routines)
CREATE TABLE public.workout_templates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE, -- NULL when is_official = TRUE
  slug          TEXT UNIQUE,
  title         TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 80),
  description   TEXT NOT NULL DEFAULT '',
  environment   TEXT NOT NULL CHECK (environment IN ('gym', 'home', 'any')),
  difficulty    TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  is_official   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((is_official = TRUE AND user_id IS NULL) OR (is_official = FALSE AND user_id IS NOT NULL))
);

CREATE TABLE public.workout_template_exercises (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id             UUID NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id             UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  sort_order              INT NOT NULL CHECK (sort_order BETWEEN 1 AND 50),
  target_sets             INT NOT NULL DEFAULT 3 CHECK (target_sets BETWEEN 1 AND 20),
  target_reps_min         INT CHECK (target_reps_min BETWEEN 1 AND 500),
  target_reps_max         INT CHECK (target_reps_max BETWEEN 1 AND 500),
  target_duration_seconds INT CHECK (target_duration_seconds BETWEEN 5 AND 7200),
  rest_seconds            INT NOT NULL DEFAULT 90 CHECK (rest_seconds BETWEEN 10 AND 600)
);

-- 7. WORKOUTS (Completed sessions persisted atomically via RPC)
CREATE TABLE public.workouts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  idempotency_key   UUID NOT NULL,
  template_id       UUID REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  title             TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  started_at        TIMESTAMPTZ NOT NULL,
  ended_at          TIMESTAMPTZ NOT NULL,
  duration_seconds  INT GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (ended_at - started_at))::INT) STORED,
  user_character_id UUID REFERENCES public.user_characters(id) ON DELETE SET NULL,
  xp_awarded        INT NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  validation_status TEXT NOT NULL DEFAULT 'valid' CHECK (validation_status IN ('valid', 'capped', 'unqualified', 'flagged')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ended_at > started_at),
  CHECK (ended_at - started_at BETWEEN INTERVAL '1 minute' AND INTERVAL '4 hours'),
  UNIQUE (user_id, idempotency_key)
);

-- 8. WORKOUT_SETS (1:N with workouts)
CREATE TABLE public.workout_sets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_id        UUID NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exercise_id       UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  set_order         INT NOT NULL CHECK (set_order BETWEEN 1 AND 100),
  reps              INT CHECK (reps BETWEEN 1 AND 500),
  weight_kg         NUMERIC(6,2) CHECK (weight_kg BETWEEN 0 AND 600),
  duration_seconds  INT CHECK (duration_seconds BETWEEN 1 AND 14400),
  is_warmup         BOOLEAN NOT NULL DEFAULT FALSE,
  is_pr             BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (reps IS NOT NULL OR duration_seconds IS NOT NULL)
);

-- 9. XP_TRANSACTIONS (Immutable audit ledger)
CREATE TABLE public.xp_transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_character_id UUID REFERENCES public.user_characters(id) ON DELETE SET NULL,
  source_type       TEXT NOT NULL CHECK (source_type IN ('workout', 'quest', 'shard_training', 'achievement', 'admin_adjustment')),
  source_id         UUID NOT NULL,
  account_xp_delta  INT NOT NULL,
  char_xp_delta     INT NOT NULL DEFAULT 0,
  shards_delta      INT NOT NULL DEFAULT 0,
  idempotency_key   TEXT NOT NULL,
  metadata          JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

-- 10. QUESTS & 11. USER_QUESTS
CREATE TABLE public.quests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              TEXT UNIQUE NOT NULL,
  cadence           TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly')),
  title             TEXT NOT NULL,
  description       TEXT NOT NULL,
  rule_type         TEXT NOT NULL CHECK (rule_type IN ('complete_workouts', 'working_sets', 'cardio_minutes')),
  target_value      INT NOT NULL CHECK (target_value > 0),
  reward_account_xp INT NOT NULL CHECK (reward_account_xp >= 0),
  reward_shards     INT NOT NULL DEFAULT 0 CHECK (reward_shards >= 0),
  is_active         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.user_quests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id        UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  period_key      TEXT NOT NULL, -- e.g. '2026-12-04' or '2026-W49'
  progress_value  INT NOT NULL DEFAULT 0 CHECK (progress_value >= 0),
  completed_at    TIMESTAMPTZ,
  claimed_at      TIMESTAMPTZ,
  UNIQUE (user_id, quest_id, period_key)
);

-- INDEXES
CREATE INDEX idx_workouts_user_ended ON public.workouts(user_id, ended_at DESC);
CREATE INDEX idx_sets_workout ON public.workout_sets(workout_id, set_order);
CREATE INDEX idx_sets_user_exercise ON public.workout_sets(user_id, exercise_id) INCLUDE (weight_kg, reps, duration_seconds);
CREATE INDEX idx_xp_tx_user_created ON public.xp_transactions(user_id, created_at DESC);
CREATE INDEX idx_user_quests_active ON public.user_quests(user_id, period_key) WHERE claimed_at IS NULL;
CREATE INDEX idx_exercises_catalog ON public.exercises(created_by, category);
CREATE INDEX idx_templates_owner ON public.workout_templates(user_id, is_official);

-- ENABLE ROW LEVEL SECURITY ON EVERY TABLE
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_evolution_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;

-- RLS POLICIES (READ-ONLY FOR PROGRESSION TABLES; OWNER-ONLY FOR USER DATA)
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "characters_select_active" ON public.characters
  FOR SELECT TO authenticated USING (is_active = TRUE);

CREATE POLICY "evolution_stages_select_all" ON public.character_evolution_stages
  FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "user_characters_select_own" ON public.user_characters
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "exercises_select_catalog_or_own" ON public.exercises
  FOR SELECT TO authenticated USING (created_by IS NULL OR created_by = auth.uid());

CREATE POLICY "exercises_insert_own" ON public.exercises
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND is_verified = FALSE);

CREATE POLICY "exercises_delete_own" ON public.exercises
  FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY "templates_select_official_or_own" ON public.workout_templates
  FOR SELECT TO authenticated USING (is_official = TRUE OR user_id = auth.uid());

CREATE POLICY "templates_insert_own" ON public.workout_templates
  FOR INSERT TO authenticated WITH CHECK (is_official = FALSE AND user_id = auth.uid());

CREATE POLICY "templates_update_own" ON public.workout_templates
  FOR UPDATE TO authenticated USING (is_official = FALSE AND user_id = auth.uid())
  WITH CHECK (is_official = FALSE AND user_id = auth.uid());

CREATE POLICY "templates_delete_own" ON public.workout_templates
  FOR DELETE TO authenticated USING (is_official = FALSE AND user_id = auth.uid());

CREATE POLICY "template_exercises_select_accessible" ON public.workout_template_exercises
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.workout_templates wt
      WHERE wt.id = template_id AND (wt.is_official = TRUE OR wt.user_id = auth.uid())
    )
  );

CREATE POLICY "template_exercises_manage_own" ON public.workout_template_exercises
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_templates wt
      WHERE wt.id = template_id AND wt.is_official = FALSE AND wt.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_templates wt
      WHERE wt.id = template_id AND wt.is_official = FALSE AND wt.user_id = auth.uid()
    )
  );

CREATE POLICY "workouts_select_own" ON public.workouts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "workout_sets_select_own" ON public.workout_sets
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "xp_transactions_select_own" ON public.xp_transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "quests_select_active" ON public.quests
  FOR SELECT TO authenticated USING (is_active = TRUE);

CREATE POLICY "user_quests_select_own" ON public.user_quests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- HARDEN PRIVILEGES: Explicitly revoke direct table mutations on progression tables
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.characters FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.character_evolution_stages FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_characters FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.workouts FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.workout_sets FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.xp_transactions FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.quests FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_quests FROM authenticated, anon;
