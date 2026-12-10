import {
  SavedStrengthAssessmentSchema,
  type SavedStrengthAssessment,
} from '../schemas/ranking';
import type { KeyValueStorage } from '../workout/persistence';

export const STRENGTH_ASSESSMENT_STORAGE_PREFIX = 'aurarank:strength_assessment:';

export function getStrengthAssessmentStorageKey(userId: string): string {
  return `${STRENGTH_ASSESSMENT_STORAGE_PREFIX}${userId}`;
}

export async function saveStrengthAssessmentLocal(
  storage: KeyValueStorage,
  userId: string,
  saved: SavedStrengthAssessment,
): Promise<void> {
  await storage.setItem(getStrengthAssessmentStorageKey(userId), JSON.stringify(saved));
}

export async function loadStrengthAssessmentLocal(
  storage: KeyValueStorage,
  userId: string,
): Promise<SavedStrengthAssessment | null> {
  const raw = await storage.getItem(getStrengthAssessmentStorageKey(userId));
  if (!raw) return null;

  try {
    const parsed = SavedStrengthAssessmentSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
