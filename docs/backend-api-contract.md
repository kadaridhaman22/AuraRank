# AuraRank Backend RPC Contract (For `packages/core` & `apps/mobile`)

All progression writes go strictly through Supabase `supabase.rpc(...)` calls. Never perform direct `INSERT`/`UPDATE`/`DELETE` on progression tables (`profiles`, `workouts`, `workout_sets`, `user_characters`, `xp_transactions`, `user_quests`, `user_achievements`).

## 1. `initialize_profile`
Call once after initial sign-up onboarding.
- **Params:**
  - `p_username: string` (`^[a-zA-Z0-9_]{3,24}$`)
  - `p_starter_character_slug?: StarterCharacterSlug` (any of the 10 active starter companions in `CHARACTER_CATALOG`, default `'kairo-vanguard'`)
  - `p_timezone?: string` (default `'Asia/Kolkata'`)
  - `p_weekly_target?: number` (`1..7`, default `3`)
  - `p_experience_level?: 'beginner' | 'intermediate' | 'advanced'`
  - `p_primary_goal?: 'strength' | 'hypertrophy' | 'fat_loss' | 'endurance' | 'general_fitness'`
  - `p_training_environment?: 'gym' | 'home' | 'both'`
  - `p_bodyweight_kg?: number | null`
  - `p_height_cm?: number | null`
- **Returns:** `{ status: 'initialized' | 'already_initialized', active_character_id?: string }`

## 2. `update_profile_settings`
- **Params:** Any subset of `p_weekly_target`, `p_bodyweight_kg`, `p_timezone` (30-day cooldown), `p_active_character_id`, `p_experience_level`, `p_primary_goal`, `p_training_environment`, `p_height_cm`.
- **Returns:** `{ status: 'updated' }`

## 3. `sync_active_quests`
Call when opening Home / Quests screen to initialize today's daily and this week's weekly quests.
- **Params:** None
- **Returns:** Array of `{ user_quest_id, quest_id, slug, cadence, title, description, rule_type, target_value, progress_value, reward_account_xp, reward_shards, character_slug, focus_category, period_key, completed_at, claimed_at }`

## 4. `complete_workout`
Atomic workout save + anti-cheat + XP + PRs + streaks + quests + achievements.
- **Params:**
  - `p_idempotency_key: string` (client UUID generated once per completed workout)
  - `p_title: string`
  - `p_started_at: string` (ISO-8601 UTC)
  - `p_ended_at: string` (ISO-8601 UTC; wall-clock end)
  - `p_active_seconds: integer` (60..14400; active workout time)
  - `p_paused_seconds: integer` (nonnegative; active + paused must match wall duration within 1 second). For backward-compatible direct callers, omitting both uses wall duration as active and 0 paused; supplying only one is rejected.
  - `p_template_id?: string | null`
  - `p_sets: Array<{ exercise_id: string; reps?: number | null; weight_kg?: number; duration_seconds?: number | null; is_warmup?: boolean }>`
- **Returns:**
  `{ status: 'completed' | 'idempotent_replay', workout_id, xp_awarded, char_xp_gained?, validation_status, account_xp?, account_level, rank_tier, char_level?, prs_hit?, streak_weeks, achievements_unlocked? }`

## 5. `claim_quest`
- **Params:** `{ p_user_quest_id: string }`
- **Returns:** `{ status: 'claimed' | 'already_claimed', reward_account_xp?, reward_shards?, account_level?, rank_tier? }`

## 6. `claim_achievement`
- **Params:** `{ p_user_achievement_id: string }`
- **Returns:** `{ status: 'claimed' | 'already_claimed', reward_account_xp?, reward_shards?, account_level?, rank_tier? }`

## 7. `train_character_with_shards`
- **Params:** `{ p_user_character_id: string, p_shards: number (1..500), p_idempotency_key: string }`
- **Returns:** `{ status: 'trained' | 'idempotent_replay', shards_spent?, char_xp_gained?, char_xp, char_level, remaining_shards? }`

## 8. `evolve_character`
- **Params:** `{ p_user_character_id: string }`
- **Returns:** `{ status: 'evolved', new_stage, stage_title, asset_key }`

## 9. `create_custom_workout_template`
Atomic custom routine creation (inserts `workout_templates` + `workout_template_exercises` in one transaction).
- **Params:** `{ p_title: string, p_description?: string, p_environment: 'gym' | 'home' | 'any', p_difficulty: 'beginner' | 'intermediate' | 'advanced', p_exercises: Array<{ exercise_id, target_sets, target_reps_min?, target_reps_max?, target_duration_seconds?, rest_seconds }> }`
- **Returns:** Created `WorkoutTemplate` row JSON object.

## 10. `update_custom_workout_template`
Atomic custom routine update (verifies ownership and `is_official = FALSE`, updates `workout_templates`, and replaces `workout_template_exercises` in one transaction).
- **Params:** `{ p_template_id: string, p_title: string, p_description?: string, p_environment: 'gym' | 'home' | 'any', p_difficulty: 'beginner' | 'intermediate' | 'advanced', p_exercises: Array<{ exercise_id, target_sets, target_reps_min?, target_reps_max?, target_duration_seconds?, rest_seconds }> }`
- **Returns:** Updated `WorkoutTemplate` row JSON object.

## 11. `save_strength_assessment`
Persists calibrated strength ranking, bodyweight, age, split schedule, and lift PRs onto the caller's profile.
- **Params:** `{ p_experience_level, p_bodyweight_kg, p_age, p_gym_split_preset, p_split_schedule (7-day JSON array), p_lift_prs (JSON object), p_strength_rank_tier ('E'..'S'), p_strength_assessment (JSON object) }`
- **Returns:** `{ status: 'saved', strength_rank_tier }`

## 12. `ensure_starter_characters`
Idempotently unlocks any missing active Stage 1 starter companions for the caller's initialized profile.
- **Params:** None
- **Returns:** `{ status: 'ok', unlocked_count }`
