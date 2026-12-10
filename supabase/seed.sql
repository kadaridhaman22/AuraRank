-- AuraRank MVP Seed Data
-- 10 selectable starter characters (3 stages each), Starter Exercises, Gym & Home Templates, Daily/Weekly Quests

-- 1. STARTER CHARACTERS
INSERT INTO public.characters (slug, name, archetype, rarity, lore, focus_bonus, unlock_rule)
VALUES
  (
    'kairo-vanguard',
    'Kairo, Iron Vanguard',
    'vanguard',
    'common',
    'A disciplined frontline breaker forged in relentless strength trials.',
    '{"category":"strength","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'ren-striker',
    'Ren, Shadow Striker',
    'striker',
    'common',
    'An agile street-calisthenics hunter who turns bodyweight mastery into speed.',
    '{"category":"bodyweight","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'aria-sage',
    'Aria, Tempest Sage',
    'sage',
    'common',
    'An endurance specialist whose stamina keeps the aura burning past exhaustion.',
    '{"category":"cardio","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'torin-sentinel',
    'Torin, Stone Sentinel',
    'vanguard',
    'common',
    'A steadfast guardian known for patience, resilience, and measured force.',
    '{"category":"strength","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'dax-emberguard',
    'Dax, Ember Guard',
    'vanguard',
    'common',
    'A bold protector whose steady resolve burns brighter under pressure.',
    '{"category":"strength","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'soren-voidrunner',
    'Soren, Void Runner',
    'striker',
    'common',
    'A focused scout who moves through danger with quiet precision.',
    '{"category":"bodyweight","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'nyra-dawnweaver',
    'Nyra, Dawn Weaver',
    'sage',
    'common',
    'A calm guide who turns renewed focus into a steady source of strength.',
    '{"category":"cardio","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'mira-verdantscout',
    'Mira, Verdant Scout',
    'striker',
    'common',
    'A resourceful pathfinder who adapts quickly and never wastes a movement.',
    '{"category":"bodyweight","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'elara-moonblade',
    'Elara, Moonblade',
    'striker',
    'common',
    'A deliberate duelist whose poise turns precise timing into momentum.',
    '{"category":"bodyweight","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  ),
  (
    'talia-frostoracle',
    'Talia, Frost Oracle',
    'sage',
    'common',
    'A clear-eyed tactician who stays composed when the challenge intensifies.',
    '{"category":"cardio","char_xp_bonus_pct":10}'::jsonb,
    '{"type":"starter"}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- Evolution stages (3 stages per starter character)
INSERT INTO public.character_evolution_stages (character_id, stage_number, title, min_char_level, min_workouts_with, required_shards, asset_key)
SELECT c.id, s.stage_number, s.title, s.min_char_level, s.min_workouts_with, s.required_shards, s.asset_key
FROM public.characters c
JOIN (VALUES
  ('kairo-vanguard', 1, 'Initiate',         1,  0,   0, 'kairo_stage_1'),
  ('kairo-vanguard', 2, 'Steel Warden',    10, 10, 150, 'kairo_stage_2'),
  ('kairo-vanguard', 3, 'Titan Sovereign', 25, 30, 450, 'kairo_stage_3'),
  ('ren-striker',    1, 'Initiate',         1,  0,   0, 'ren_stage_1'),
  ('ren-striker',    2, 'Phantom Dash',    10, 10, 150, 'ren_stage_2'),
  ('ren-striker',    3, 'Eclipse Blade',   25, 30, 450, 'ren_stage_3'),
  ('aria-sage',      1, 'Initiate',         1,  0,   0, 'aria_stage_1'),
  ('aria-sage',      2, 'Gale Channeler',  10, 10, 150, 'aria_stage_2'),
  ('aria-sage',      3, 'Astral Tempest',  25, 30, 450, 'aria_stage_3'),
  ('torin-sentinel', 1, 'Initiate',         1,  0,   0, 'torin_stage_1'),
  ('torin-sentinel', 2, 'Granite Bulwark', 10, 10, 150, 'torin_stage_2'),
  ('torin-sentinel', 3, 'Mountain Bastion',25, 30, 450, 'torin_stage_3'),
  ('dax-emberguard', 1, 'Initiate',         1,  0,   0, 'dax_stage_1'),
  ('dax-emberguard', 2, 'Cinder Guard',    10, 10, 150, 'dax_stage_2'),
  ('dax-emberguard', 3, 'Forgeheart Sentinel',25,30,450, 'dax_stage_3'),
  ('soren-voidrunner',1,'Initiate',         1,  0,   0, 'soren_stage_1'),
  ('soren-voidrunner',2,'Rift Runner',      10, 10,150, 'soren_stage_2'),
  ('soren-voidrunner',3,'Voidstride Ace',   25, 30,450, 'soren_stage_3'),
  ('nyra-dawnweaver',1, 'Initiate',         1,  0,   0, 'nyra_stage_1'),
  ('nyra-dawnweaver',2, 'Daybreak Keeper',  10, 10,150, 'nyra_stage_2'),
  ('nyra-dawnweaver',3, 'Solar Oracle',     25, 30,450, 'nyra_stage_3'),
  ('mira-verdantscout',1,'Initiate',        1,  0,   0, 'mira_stage_1'),
  ('mira-verdantscout',2,'Wildwood Scout',  10, 10,150, 'mira_stage_2'),
  ('mira-verdantscout',3,'Verdant Warden',  25, 30,450, 'mira_stage_3'),
  ('elara-moonblade',1,'Initiate',           1,  0,   0, 'elara_stage_1'),
  ('elara-moonblade',2,'Moonlit Duelist',   10, 10,150, 'elara_stage_2'),
  ('elara-moonblade',3,'Starfall Blade',    25, 30,450, 'elara_stage_3'),
  ('talia-frostoracle',1,'Initiate',         1,  0,   0, 'talia_stage_1'),
  ('talia-frostoracle',2,'Frost Seer',       10, 10,150, 'talia_stage_2'),
  ('talia-frostoracle',3,'Winter Ascendant',25, 30,450, 'talia_stage_3')
) AS s(slug, stage_number, title, min_char_level, min_workouts_with, required_shards, asset_key)
  ON c.slug = s.slug
ON CONFLICT (character_id, stage_number) DO NOTHING;

-- 2. VERIFIED STARTER EXERCISES (Gym + Home + Cardio)
INSERT INTO public.exercises (slug, name, category, primary_muscle, equipment, is_verified)
VALUES
  ('barbell-bench-press',     'Barbell Bench Press',     'strength',   'chest',     'barbell',    TRUE),
  ('incline-dumbbell-press',  'Incline Dumbbell Press',  'strength',   'chest',     'dumbbell',   TRUE),
  ('barbell-squat',           'Barbell Back Squat',      'strength',   'legs',      'barbell',    TRUE),
  ('romanian-deadlift',       'Romanian Deadlift',       'strength',   'hamstrings','barbell',    TRUE),
  ('lat-pulldown',            'Lat Pulldown',            'strength',   'back',      'cable',      TRUE),
  ('seated-cable-row',        'Seated Cable Row',        'strength',   'back',      'cable',      TRUE),
  ('overhead-dumbbell-press', 'Dumbbell Shoulder Press', 'strength',   'shoulders', 'dumbbell',   TRUE),
  ('dumbbell-lateral-raise',  'Dumbbell Lateral Raise',  'strength',   'shoulders', 'dumbbell',   TRUE),
  ('dumbbell-bicep-curl',     'Dumbbell Bicep Curl',     'strength',   'biceps',    'dumbbell',   TRUE),
  ('cable-tricep-pushdown',   'Tricep Rope Pushdown',    'strength',   'triceps',   'cable',      TRUE),
  ('push-up',                 'Push-Up',                 'bodyweight', 'chest',     'bodyweight', TRUE),
  ('bodyweight-squat',        'Bodyweight Squat',        'bodyweight', 'legs',      'bodyweight', TRUE),
  ('walking-lunge',           'Walking Lunge',           'bodyweight', 'legs',      'bodyweight', TRUE),
  ('pull-up',                 'Pull-Up',                 'bodyweight', 'back',      'bodyweight', TRUE),
  ('plank',                   'Plank',                   'bodyweight', 'core',      'bodyweight', TRUE),
  ('burpee',                  'Burpee',                  'cardio',     'full_body', 'bodyweight', TRUE),
  ('treadmill-run',           'Treadmill / Outdoor Run', 'cardio',     'cardio',    'none',       TRUE),
  ('jump-rope',               'Jump Rope',               'cardio',     'cardio',    'none',       TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 3. OFFICIAL WORKOUT TEMPLATES (1 Beginner Gym + 1 Beginner Home)
INSERT INTO public.workout_templates (slug, title, description, environment, difficulty, is_official)
VALUES
  ('beginner-gym-full-body', 'Hunter Foundation (Gym Full Body)', 'Beginner 3-day full-body barbell & machine split.', 'gym', 'beginner', TRUE),
  ('beginner-home-circuit',  'Shadow Bodyweight (Home Starter)',  'Zero-equipment home strength & core circuit.',     'home', 'beginner', TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.workout_template_exercises (template_id, exercise_id, sort_order, target_sets, target_reps_min, target_reps_max, target_duration_seconds, rest_seconds)
SELECT t.id, e.id, x.sort_order, x.target_sets, x.reps_min, x.reps_max, x.dur_sec, x.rest_sec
FROM (VALUES
  ('beginner-gym-full-body', 'barbell-squat',           1, 3, 8,  10, NULL, 120),
  ('beginner-gym-full-body', 'barbell-bench-press',     2, 3, 8,  10, NULL, 120),
  ('beginner-gym-full-body', 'lat-pulldown',            3, 3, 10, 12, NULL,  90),
  ('beginner-gym-full-body', 'overhead-dumbbell-press', 4, 3, 10, 12, NULL,  90),
  ('beginner-gym-full-body', 'plank',                   5, 3, NULL, NULL, 45, 60),
  ('beginner-home-circuit',  'bodyweight-squat',        1, 3, 12, 15, NULL,  60),
  ('beginner-home-circuit',  'push-up',                 2, 3, 8,  15, NULL,  60),
  ('beginner-home-circuit',  'walking-lunge',           3, 3, 10, 12, NULL,  60),
  ('beginner-home-circuit',  'plank',                   4, 3, NULL, NULL, 45, 45)
) AS x(template_slug, exercise_slug, sort_order, target_sets, reps_min, reps_max, dur_sec, rest_sec)
JOIN public.workout_templates t ON t.slug = x.template_slug
JOIN public.exercises e ON e.slug = x.exercise_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.workout_template_exercises wte
  WHERE wte.template_id = t.id AND wte.sort_order = x.sort_order
);

-- 4. STARTER DAILY & WEEKLY QUESTS
INSERT INTO public.quests (slug, cadence, title, description, rule_type, target_value, reward_account_xp, reward_shards)
VALUES
  ('daily-complete-1-workout', 'daily',  'Daily Awakening',   'Complete 1 qualified workout today.',       'complete_workouts', 1,  75,  25),
  ('daily-10-working-sets',    'daily',  'Volume Discipline', 'Log at least 10 working sets today.',       'working_sets',     10,  60,  20),
  ('weekly-3-workouts',        'weekly', 'Hunter Consistency','Complete 3 qualified workouts this week.',  'complete_workouts', 3, 250, 100)
ON CONFLICT (slug) DO NOTHING;

-- 5. STARTER ACHIEVEMENTS
INSERT INTO public.achievements (slug, title, description, category, rule_type, target_value, reward_account_xp, reward_shards, badge_key)
VALUES
  ('first-awakening',  'First Awakening',   'Complete your very first qualified workout.', 'milestone',   'total_workouts',     1,   100,  50, 'badge_first_workout'),
  ('iron-habit',       'Iron Habit',        'Complete 10 qualified workouts.',             'consistency', 'total_workouts',    10,   250, 100, 'badge_10_workouts'),
  ('century-sets',     'Century Sets',      'Log 100 total working sets.',                 'volume',      'total_working_sets',100,  200,  75, 'badge_100_sets'),
  ('four-week-streak', 'Unbroken Rhythm',   'Maintain a 4-week consistency streak.',       'consistency', 'streak_weeks',       4,   300, 150, 'badge_4w_streak'),
  ('d-rank-hunter',    'D-Rank Promotion',  'Reach Account Level 5 (D-Rank).',             'milestone',   'account_level',      5,   150,  75, 'badge_d_rank'),
  ('limit-breaker',    'Limit Breaker',     'Hit your first verified Personal Record.',    'strength',    'prs_hit',            1,   120,  50, 'badge_first_pr'),
  ('first-evolution',  'Aura Awakened',     'Evolve a character to Stage 2.',              'character',   'character_stage',    2,   250, 100, 'badge_stage_2')
ON CONFLICT (slug) DO NOTHING;
