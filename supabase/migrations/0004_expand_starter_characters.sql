-- AuraRank Additive Migration 0004
-- Safely adds the 7 expanded starter characters (and their 21 evolution stages)
-- with balanced +10% archetype focus bonuses, without modifying or deleting
-- existing character IDs, user_characters rows, or progression records.

INSERT INTO public.characters (slug, name, archetype, rarity, lore, focus_bonus, unlock_rule)
VALUES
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
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  archetype = EXCLUDED.archetype,
  rarity = EXCLUDED.rarity,
  lore = EXCLUDED.lore,
  focus_bonus = EXCLUDED.focus_bonus,
  unlock_rule = EXCLUDED.unlock_rule,
  is_active = TRUE;

INSERT INTO public.character_evolution_stages (
  character_id, stage_number, title, min_char_level, min_workouts_with, required_shards, asset_key
)
SELECT c.id, s.stage_number, s.title, s.min_char_level, s.min_workouts_with, s.required_shards, s.asset_key
FROM public.characters c
JOIN (VALUES
  ('torin-sentinel',    1, 'Initiate',            1,  0,   0, 'torin_stage_1'),
  ('torin-sentinel',    2, 'Granite Bulwark',    10, 10, 150, 'torin_stage_2'),
  ('torin-sentinel',    3, 'Mountain Bastion',   25, 30, 450, 'torin_stage_3'),
  ('dax-emberguard',    1, 'Initiate',            1,  0,   0, 'dax_stage_1'),
  ('dax-emberguard',    2, 'Cinder Guard',       10, 10, 150, 'dax_stage_2'),
  ('dax-emberguard',    3, 'Forgeheart Sentinel',25, 30, 450, 'dax_stage_3'),
  ('soren-voidrunner',  1, 'Initiate',            1,  0,   0, 'soren_stage_1'),
  ('soren-voidrunner',  2, 'Rift Runner',        10, 10, 150, 'soren_stage_2'),
  ('soren-voidrunner',  3, 'Voidstride Ace',     25, 30, 450, 'soren_stage_3'),
  ('nyra-dawnweaver',   1, 'Initiate',            1,  0,   0, 'nyra_stage_1'),
  ('nyra-dawnweaver',   2, 'Daybreak Keeper',    10, 10, 150, 'nyra_stage_2'),
  ('nyra-dawnweaver',   3, 'Solar Oracle',       25, 30, 450, 'nyra_stage_3'),
  ('mira-verdantscout', 1, 'Initiate',            1,  0,   0, 'mira_stage_1'),
  ('mira-verdantscout', 2, 'Wildwood Scout',     10, 10, 150, 'mira_stage_2'),
  ('mira-verdantscout', 3, 'Verdant Warden',     25, 30, 450, 'mira_stage_3'),
  ('elara-moonblade',   1, 'Initiate',            1,  0,   0, 'elara_stage_1'),
  ('elara-moonblade',   2, 'Moonlit Duelist',    10, 10, 150, 'elara_stage_2'),
  ('elara-moonblade',   3, 'Starfall Blade',     25, 30, 450, 'elara_stage_3'),
  ('talia-frostoracle', 1, 'Initiate',            1,  0,   0, 'talia_stage_1'),
  ('talia-frostoracle', 2, 'Frost Seer',         10, 10, 150, 'talia_stage_2'),
  ('talia-frostoracle', 3, 'Winter Ascendant',   25, 30, 450, 'talia_stage_3')
) AS s(slug, stage_number, title, min_char_level, min_workouts_with, required_shards, asset_key)
  ON c.slug = s.slug
ON CONFLICT (character_id, stage_number) DO UPDATE
SET
  title = EXCLUDED.title,
  min_char_level = EXCLUDED.min_char_level,
  min_workouts_with = EXCLUDED.min_workouts_with,
  required_shards = EXCLUDED.required_shards,
  asset_key = EXCLUDED.asset_key;
