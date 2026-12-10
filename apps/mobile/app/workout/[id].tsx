import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { WorkoutDetailScreen } from '@/src/features/workouts/WorkoutDetailScreen';

export default function WorkoutDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkoutDetailScreen key={String(id)} workoutId={String(id)} />;
}
