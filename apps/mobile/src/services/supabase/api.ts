import {
  AchievementSchema,
  CharacterEvolutionStageSchema,
  CharacterSchema,
  ClaimAchievementRequestSchema,
  ClaimAchievementResponseSchema,
  ClaimQuestRequestSchema,
  ClaimQuestResponseSchema,
  CompleteWorkoutRequestSchema,
  CompleteWorkoutResponseSchema,
  ExerciseSchema,
  InitializeProfileRequestSchema,
  InitializeProfileResponseSchema,
  SyncActiveQuestsResponseSchema,
  UpdateProfileSettingsRequestSchema,
  UpdateProfileSettingsResponseSchema,
  UserAchievementSchema,
  UserCharacterSchema,
  UserFitnessProfileSchema,
  WorkoutSessionSchema,
  WorkoutTemplateExerciseSchema,
  WorkoutTemplateSchema,
  type Achievement,
  type ActiveQuestItem,
  type Character,
  type CharacterEvolutionStage,
  type ClaimAchievementResponse,
  type ClaimQuestResponse,
  type CompleteWorkoutRequest,
  type CompleteWorkoutResponse,
  type Exercise,
  type ExerciseCategory,
  type InitializeProfileRequest,
  type InitializeProfileResponse,
  type TemplateDifficulty,
  type TemplateEnvironment,
  type UpdateProfileSettingsRequest,
  type UpdateProfileSettingsResponse,
  type UserAchievement,
  type UserCharacter,
  type UserFitnessProfile,
  type WorkoutSession,
  type WorkoutTemplate,
  type WorkoutTemplateExercise,
} from '@aurarank/core';
import { z } from 'zod';
import { requireSupabase } from './client';

export async function fetchOwnProfile(userId: string): Promise<UserFitnessProfile | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return UserFitnessProfileSchema.parse(data);
}

export async function initializeProfile(
  input: InitializeProfileRequest,
): Promise<InitializeProfileResponse> {
  const client = requireSupabase();
  const payload = InitializeProfileRequestSchema.parse(input);
  const { data, error } = await client.rpc('initialize_profile', payload);
  if (error) throw error;
  return InitializeProfileResponseSchema.parse(data);
}

export async function updateProfileSettings(
  input: UpdateProfileSettingsRequest,
): Promise<UpdateProfileSettingsResponse> {
  const client = requireSupabase();
  const payload = UpdateProfileSettingsRequestSchema.parse(input);
  const { data, error } = await client.rpc('update_profile_settings', payload);
  if (error) throw error;
  return UpdateProfileSettingsResponseSchema.parse(data);
}

export async function syncActiveQuests(): Promise<ActiveQuestItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('sync_active_quests');
  if (error) throw error;
  return SyncActiveQuestsResponseSchema.parse(data ?? []);
}

export async function claimQuest(userQuestId: string): Promise<ClaimQuestResponse> {
  const client = requireSupabase();
  const payload = ClaimQuestRequestSchema.parse({ p_user_quest_id: userQuestId });
  const { data, error } = await client.rpc('claim_quest', payload);
  if (error) throw error;
  return ClaimQuestResponseSchema.parse(data);
}

export async function fetchCharactersCatalog(): Promise<Character[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('characters')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return z.array(CharacterSchema).parse(data ?? []);
}

export async function fetchEvolutionStages(): Promise<CharacterEvolutionStage[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('character_evolution_stages')
    .select('*')
    .order('stage_number', { ascending: true });
  if (error) throw error;
  return z.array(CharacterEvolutionStageSchema).parse(data ?? []);
}

export async function fetchUserCharacters(userId: string): Promise<UserCharacter[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_characters')
    .select('*')
    .eq('user_id', userId)
    .order('unlocked_at', { ascending: true });
  if (error) throw error;
  return z.array(UserCharacterSchema).parse(data ?? []);
}

export async function fetchWorkoutTemplates(): Promise<WorkoutTemplate[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('workout_templates')
    .select('*')
    .order('is_official', { ascending: false })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return z.array(WorkoutTemplateSchema).parse(data ?? []);
}

export async function fetchAchievementsCatalog(): Promise<Achievement[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('achievements')
    .select('*')
    .eq('is_active', true)
    .order('target_value', { ascending: true });
  if (error) throw error;
  return z.array(AchievementSchema).parse(data ?? []);
}

export async function fetchUserAchievements(userId: string): Promise<UserAchievement[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_achievements')
    .select('*')
    .eq('user_id', userId);
  if (error) throw error;
  return z.array(UserAchievementSchema).parse(data ?? []);
}

export async function claimAchievement(
  userAchievementId: string,
): Promise<ClaimAchievementResponse> {
  const client = requireSupabase();
  const payload = ClaimAchievementRequestSchema.parse({
    p_user_achievement_id: userAchievementId,
  });
  const { data, error } = await client.rpc('claim_achievement', payload);
  if (error) throw error;
  return ClaimAchievementResponseSchema.parse(data);
}

export interface TemplateExerciseDetail {
  templateExercise: WorkoutTemplateExercise;
  exercise: Exercise;
}

export async function fetchExercises(): Promise<Exercise[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exercises')
    .select('*')
    .order('is_verified', { ascending: false })
    .order('name', { ascending: true });
  if (error) throw error;
  return z.array(ExerciseSchema).parse(data ?? []);
}

export async function createCustomExercise(input: {
  userId: string;
  name: string;
  category: ExerciseCategory;
  primary_muscle: string;
  equipment: string;
}): Promise<Exercise> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exercises')
    .insert({
      created_by: input.userId,
      name: input.name.trim(),
      category: input.category,
      primary_muscle: input.primary_muscle.trim(),
      equipment: input.equipment.trim(),
      is_verified: false,
    })
    .select('*')
    .single();
  if (error) throw error;
  return ExerciseSchema.parse(data);
}

export async function fetchWorkoutTemplateExercises(
  templateId: string,
): Promise<TemplateExerciseDetail[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('workout_template_exercises')
    .select('*, exercises(*)')
    .eq('template_id', templateId)
    .order('sort_order', { ascending: true });
  if (error) throw error;

  return (data ?? []).map((row) => {
    const raw = row as Record<string, unknown>;
    const exerciseData = raw.exercises;
    return {
      templateExercise: WorkoutTemplateExerciseSchema.parse(raw),
      exercise: ExerciseSchema.parse(exerciseData),
    };
  });
}

export async function createCustomWorkoutTemplate(input: {
  userId: string;
  title: string;
  description?: string;
  environment: TemplateEnvironment;
  difficulty: TemplateDifficulty;
  exercises: Array<{
    exerciseId: string;
    targetSets: number;
    targetRepsMin: number | null;
    targetDurationSeconds: number | null;
    restSeconds: number;
  }>;
}): Promise<WorkoutTemplate> {
  const client = requireSupabase();
  const { data: templateRow, error: tplError } = await client
    .from('workout_templates')
    .insert({
      user_id: input.userId,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      environment: input.environment,
      difficulty: input.difficulty,
      is_official: false,
    })
    .select('*')
    .single();

  if (tplError) throw tplError;
  const createdTemplate = WorkoutTemplateSchema.parse(templateRow);

  if (input.exercises.length > 0) {
    const rows = input.exercises.map((ex, index) => ({
      template_id: createdTemplate.id,
      exercise_id: ex.exerciseId,
      sort_order: index + 1,
      target_sets: ex.targetSets,
      target_reps_min: ex.targetRepsMin,
      target_reps_max: ex.targetRepsMin,
      target_duration_seconds: ex.targetDurationSeconds,
      rest_seconds: ex.restSeconds,
    }));

    const { error: exError } = await client
      .from('workout_template_exercises')
      .insert(rows);
    if (exError) throw exError;
  }

  return createdTemplate;
}

export async function completeWorkout(
  input: CompleteWorkoutRequest,
): Promise<CompleteWorkoutResponse> {
  const client = requireSupabase();
  const payload = CompleteWorkoutRequestSchema.parse(input);
  const { data, error } = await client.rpc('complete_workout', payload);
  if (error) throw error;
  return CompleteWorkoutResponseSchema.parse(data);
}

export async function fetchRecentWorkouts(
  userId: string,
  limit: number = 10,
): Promise<WorkoutSession[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('workouts')
    .select('*')
    .eq('user_id', userId)
    .order('ended_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return z.array(WorkoutSessionSchema).parse(data ?? []);
}
