-- AuraRank Additive Migration 0007
-- Explicitly grant schema usage and least-privilege table permissions to `authenticated`.
-- Newer Supabase projects do not automatically grant SELECT/DML on new public tables,
-- which causes `permission denied for table profiles` after sign-in.
-- RLS policies remain enforced on every table; progression tables stay read-only.

GRANT USAGE ON SCHEMA public TO authenticated;

-- Read-only progression & catalog tables (mutations occur strictly via SECURITY DEFINER RPCs)
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.characters TO authenticated;
GRANT SELECT ON public.character_evolution_stages TO authenticated;
GRANT SELECT ON public.user_characters TO authenticated;
GRANT SELECT ON public.workouts TO authenticated;
GRANT SELECT ON public.workout_sets TO authenticated;
GRANT SELECT ON public.xp_transactions TO authenticated;
GRANT SELECT ON public.quests TO authenticated;
GRANT SELECT ON public.user_quests TO authenticated;
GRANT SELECT ON public.achievements TO authenticated;
GRANT SELECT ON public.user_achievements TO authenticated;

-- User-customizable tables (protected by RLS ownership policies)
GRANT SELECT, INSERT, DELETE ON public.exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_templates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_template_exercises TO authenticated;
