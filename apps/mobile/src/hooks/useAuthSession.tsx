import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AccountSessionCoordinator,
  type ActiveQuestItem,
  type UserFitnessProfile,
} from '@aurarank/core';
import { supabase, supabaseConfigError } from '@/src/services/supabase/client';
import { fetchOwnProfile, syncActiveQuests } from '@/src/services/supabase/api';
import { useCelebration } from '@/src/hooks/useCelebration';
import { withTimeout } from '@/src/utilities/asyncTimeout';

interface AuthContextValue {
  session: Session | null;
  profile: UserFitnessProfile | null;
  activeQuests: ActiveQuestItem[];
  initializing: boolean;
  profileLoading: boolean;
  configError: string | null;
  profileError: string | null;
  pendingPasswordSetup: boolean;
  setPendingPasswordSetup: (pending: boolean) => void;
  refreshProfile: () => Promise<void>;
  refreshQuests: () => Promise<void>;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    const msg = typeof record.message === 'string' ? record.message : '';
    const code = typeof record.code === 'string' ? record.code : '';
    const details = typeof record.details === 'string' ? record.details : '';
    const hint = typeof record.hint === 'string' ? record.hint : '';
    const parts = [msg, code ? `(${code})` : '', details, hint].filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' ');
    }
  }
  return fallback;
}

function isAuthSessionError(err: unknown): boolean {
  const msg = extractErrorMessage(err, '').toLowerCase();
  return (
    msg.includes('jwt') ||
    msg.includes('pgrst301') ||
    msg.includes('sub claim') ||
    msg.includes('invalid token') ||
    msg.includes('session_not_found')
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { triggerLevelUp } = useCelebration();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserFitnessProfile | null>(null);
  const [activeQuests, setActiveQuests] = useState<ActiveQuestItem[]>([]);
  const [initializing, setInitializing] = useState(Boolean(supabase));
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [pendingPasswordSetup, setPendingPasswordSetup] = useState(false);

  const mountedRef = useRef(true);
  const coordinatorRef = useRef(new AccountSessionCoordinator());
  const prevProfileRef = useRef<UserFitnessProfile | null>(null);

  const loadProfileAndQuests = useCallback(async (userId: string) => {
    const coordinator = coordinatorRef.current;
    const ticket = coordinator.beginProfileLoad(userId);
    setProfileLoading(true);
    setProfileError(null);

    try {
      const ownProfile = await withTimeout(
        fetchOwnProfile(userId),
        'Loading your hunter profile timed out. Check your connection and retry.',
        15000,
      );
      if (!mountedRef.current || !coordinator.isProfileTicketCurrent(ticket)) {
        return;
      }

      const prev = prevProfileRef.current;
      if (
        prev &&
        ownProfile &&
        prev.id === ownProfile.id &&
        ownProfile.account_level > prev.account_level
      ) {
        triggerLevelUp({
          kind: 'account',
          username: ownProfile.username,
          previousLevel: prev.account_level,
          newLevel: ownProfile.account_level,
          previousRank: prev.rank_tier,
          newRank: ownProfile.rank_tier,
        });
      }
      prevProfileRef.current = ownProfile;
      setProfile(ownProfile);

      if (ownProfile) {
        const quests = await withTimeout(
          syncActiveQuests(),
          'Syncing quests timed out. Check your connection and retry.',
          15000,
        );
        if (
          !mountedRef.current ||
          !coordinator.isProfileTicketCurrent(ticket) ||
          !coordinator.isQuestTicketCurrent(ticket)
        ) {
          return;
        }
        setActiveQuests(quests);
      } else {
        setActiveQuests([]);
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[AuraRank Auth] loadProfileAndQuests error:', err);
      }
      if (!mountedRef.current || !coordinator.isProfileTicketCurrent(ticket)) {
        return;
      }
      if (supabase && isAuthSessionError(err)) {
        const { error: userErr } = await supabase.auth.getUser();
        if (!mountedRef.current || !coordinator.isTicketAccountCurrent(ticket.epoch, userId)) {
          return;
        }
        if (userErr && userErr.status && userErr.status >= 400 && userErr.status < 500) {
          coordinator.signOut();
          await supabase.auth.signOut({ scope: 'local' });
          if (!mountedRef.current) return;
          setSession(null);
          setProfile(null);
          setActiveQuests([]);
          setPendingPasswordSetup(false);
          setProfileError(null);
          return;
        }
      }
      setProfileError(extractErrorMessage(err, 'Failed to load hunter profile.'));
    } finally {
      if (mountedRef.current && coordinator.isProfileTicketCurrent(ticket)) {
        setProfileLoading(false);
      }
    }
  }, [triggerLevelUp]);

  useEffect(() => {
    mountedRef.current = true;
    const coordinator = coordinatorRef.current;
    if (!supabase) {
      return () => {
        mountedRef.current = false;
      };
    }

    const applySessionSnapshot = async (nextSession: Session | null, forceReload: boolean) => {
      if (!mountedRef.current) return;
      const nextUserId = nextSession?.user.id ?? null;
      const { userChanged } = coordinator.applySessionUser(nextUserId);

      if (userChanged) {
        setProfile(null);
        prevProfileRef.current = null;
        setActiveQuests([]);
        setProfileError(null);
        if (!nextUserId) {
          setPendingPasswordSetup(false);
          setProfileLoading(false);
        }
      }

      setSession(nextSession);

      if (nextUserId && (userChanged || forceReload)) {
        await loadProfileAndQuests(nextUserId);
      }
    };

    withTimeout(
      supabase.auth.getSession(),
      'Session initialization timed out.',
      10000,
    )
      .then(async ({ data }) => {
        // Never let a slower initial getSession overwrite a newer onAuthStateChange transition
        if (!coordinator.hasSeenAuthEvent()) {
          await applySessionSnapshot(data.session, false);
        }
      })
      .catch((err) => {
        if (__DEV__) {
          console.warn('[AuraRank Auth] initial getSession error:', err);
        }
      })
      .finally(() => {
        if (mountedRef.current) {
          setInitializing(false);
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mountedRef.current) return;
        coordinator.markAuthEventSeen();
        const shouldReload = event === 'SIGNED_IN' || event === 'USER_UPDATED';
        await applySessionSnapshot(nextSession, shouldReload);
      },
    );

    return () => {
      mountedRef.current = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfileAndQuests]);

  const refreshProfile = useCallback(async () => {
    const userId = coordinatorRef.current.getUserId();
    if (userId) {
      await loadProfileAndQuests(userId);
    }
  }, [loadProfileAndQuests]);

  const refreshQuests = useCallback(async () => {
    const coordinator = coordinatorRef.current;
    const userId = coordinator.getUserId();
    if (!userId || !profile || profile.id !== userId) return;
    const ticket = coordinator.beginQuestLoad(userId);
    const quests = await syncActiveQuests();
    if (!mountedRef.current || !coordinator.isQuestTicketCurrent(ticket)) {
      return;
    }
    setActiveQuests(quests);
  }, [profile]);

  const refreshSession = useCallback(async () => {
    if (!supabase) return;
    const coordinator = coordinatorRef.current;
    const accountEpoch = coordinator.getEpoch();
    const targetUserId = coordinator.getUserId();
    const { data } = await supabase.auth.refreshSession();
    if (!mountedRef.current || accountEpoch !== coordinator.getEpoch()) return;

    const refreshed = data.session ?? (await supabase.auth.getSession()).data.session;
    if (!mountedRef.current || accountEpoch !== coordinator.getEpoch()) return;
    if (refreshed && targetUserId && refreshed.user.id !== targetUserId) return;
    setSession(refreshed);
  }, []);

  const signOut = useCallback(async () => {
    coordinatorRef.current.signOut();
    setPendingPasswordSetup(false);
    setProfile(null);
    prevProfileRef.current = null;
    setActiveQuests([]);
    setProfileError(null);
    setProfileLoading(false);
    setSession(null);

    if (!supabase) return;
    await supabase.auth.signOut();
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
        pendingPasswordSetup,
        setPendingPasswordSetup,
        refreshProfile,
        refreshQuests,
        refreshSession,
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
