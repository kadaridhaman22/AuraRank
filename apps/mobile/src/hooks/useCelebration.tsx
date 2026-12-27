import React, { createContext, useCallback, useContext, useState } from 'react';
import type { RankTier } from '@aurarank/core';

export interface LevelUpCelebrationEvent {
  id: string;
  kind: 'account' | 'companion';
  username: string;
  previousLevel: number;
  newLevel: number;
  previousRank?: RankTier;
  newRank?: RankTier;
  companionName?: string;
  greetingMessage?: string;
}

interface CelebrationContextValue {
  celebration: LevelUpCelebrationEvent | null;
  triggerLevelUp: (event: Omit<LevelUpCelebrationEvent, 'id'>) => void;
  dismissCelebration: () => void;
}

const CelebrationContext = createContext<CelebrationContextValue | undefined>(undefined);

export function CelebrationProvider({ children }: { children: React.ReactNode }) {
  const [celebration, setCelebration] = useState<LevelUpCelebrationEvent | null>(null);

  const triggerLevelUp = useCallback((event: Omit<LevelUpCelebrationEvent, 'id'>) => {
    setCelebration({
      ...event,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    });
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  return (
    <CelebrationContext.Provider value={{ celebration, triggerLevelUp, dismissCelebration }}>
      {children}
    </CelebrationContext.Provider>
  );
}

export function useCelebration(): CelebrationContextValue {
  const ctx = useContext(CelebrationContext);
  if (!ctx) {
    throw new Error('useCelebration must be used inside CelebrationProvider.');
  }
  return ctx;
}
