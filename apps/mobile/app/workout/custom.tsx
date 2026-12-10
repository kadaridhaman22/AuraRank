import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { CustomWorkoutScreen } from '@/src/features/workouts/CustomWorkoutScreen';

export default function CustomWorkoutRoute() {
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  const editId = typeof templateId === 'string' ? templateId : null;
  return <CustomWorkoutScreen key={editId ?? 'new'} editTemplateId={editId} />;
}
