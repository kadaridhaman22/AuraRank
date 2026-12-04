import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ActiveQuestItem, UserFitnessProfile } from '@aurarank/core';
import { supabase, supabaseConfigError } from '@/src/services/supabase/client';
import { fetchOwnProfile, syncActiveQuests } from '@/src/services/supabase/api';

interface AuthContextValue {
  session: Session | null;
  profile: UserFitnessProfile | null;
  activeQuests: ActiveQuestItem[];
  initializing: boolean;
  profileLoading: boolean;
  configError: string | null;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  refreshQuests: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserFitnessProfile | null>(null);
  const [activeQuests, setActiveQuests] = useState<ActiveQuestItem[]>([]);
  const [initializing, setInitializing] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfileAndQuests = useCallback(async (userId: string) => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const ownProfile = await fetchOwnProfile(userId);
      setProfile(ownProfile);
      if (ownProfile) {
        const quests = await syncActiveQuests();
        setActiveQuests(quests);
      } else {
        setActiveQuests([]);
      }
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to load hunter profile.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setInitializing(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user.id) {
        await loadProfileAndQuests(data.session.user.id);
      }
      if (mounted) setInitializing(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user.id) {
          await loadProfileAndQuests(nextSession.user.id);
        } else {
          setProfile(null);
          setActiveQuests([]);
        }
      },
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfileAndQuests]);

  const refreshProfile = useCallback(async () => {
    if (session?.user.id) {
      await loadProfileAndQuests(session.user.id);
    }
  }, [loadProfileAndQuests, session?.user.id]);

  const refreshQuests = useCallback(async () => {
    if (!session?.user.id || !profile) return;
    const quests = await syncActiveQuests();
    setActiveQuests(quests);
  }, [profile, session?.user.id]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setActiveQuests([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        activeQuests,
        initializing,
        profileLoading,
        configError: supabaseConfigError,
        profileError,
        refreshProfile,
        refreshQuests,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
