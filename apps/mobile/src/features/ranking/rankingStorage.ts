import {
  evaluateLiftRankAndHeroComparison,
  GYM_SPLIT_PRESETS,
  loadStrengthAssessmentLocal,
  SavedStrengthAssessmentSchema,
  saveStrengthAssessmentLocal,
  StrengthAssessmentInputSchema,
  type SavedStrengthAssessment,
  type StrengthAssessmentInput,
  type UserFitnessProfile,
} from '@aurarank/core';
import { mobileStorage } from '@/src/services/storage/asyncStorage';
import { saveStrengthAssessmentToSupabase } from '@/src/services/supabase/api';

export async function loadSavedStrengthAssessment(
  profile: UserFitnessProfile,
): Promise<SavedStrengthAssessment | null> {
  if (profile.strength_assessment) {
    const parsedRemote = SavedStrengthAssessmentSchema.safeParse(profile.strength_assessment);
    if (parsedRemote.success) {
      return parsedRemote.data;
    }
  }

  return loadStrengthAssessmentLocal(mobileStorage, profile.id);
}

export async function persistStrengthAssessment(
  userId: string,
  input: StrengthAssessmentInput,
): Promise<{ saved: SavedStrengthAssessment; fullRpcSaved: boolean }> {
  const validatedInput = StrengthAssessmentInputSchema.parse(input);
  const result = evaluateLiftRankAndHeroComparison(validatedInput);
  const saved: SavedStrengthAssessment = {
    input: validatedInput,
    result,
    updatedAt: new Date().toISOString(),
  };

  await saveStrengthAssessmentLocal(mobileStorage, userId, saved);
  const { fullRpcSaved } = await saveStrengthAssessmentToSupabase(saved);
  return { saved, fullRpcSaved };
}

export function buildDefaultAssessmentInput(profile?: UserFitnessProfile | null): StrengthAssessmentInput {
  return {
    experienceLevel: profile?.experience_level ?? 'beginner',
    bodyweightKg: profile?.bodyweight_kg ?? 70,
    age: profile?.age ?? 22,
    splitPreset: 'ppl',
    splitSchedule: GYM_SPLIT_PRESETS.ppl.schedule,
    prs: {},
  };
}
