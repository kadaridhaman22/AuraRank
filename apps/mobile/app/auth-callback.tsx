import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { parseOAuthCallbackParams } from '@aurarank/core';
import { AuraRankBackdrop } from '@/src/components/AuraRankBackdrop';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import {
  exchangeOAuthCode,
  formatAuthErrorMessage,
  setSessionFromTokens,
  verifyEmailTokenHash,
} from '@/src/features/auth/authService';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

function clearWebCallbackQuery() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.history.replaceState(null, '', '/auth-callback');
  }
}

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { session, profile, initializing, profileLoading, refreshProfile } = useAuth();
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_description?: string;
    token_hash?: string;
    type?: string;
  }>();
  const linkingUrl = Linking.useURL();
  const handledKeyRef = useRef<string | null>(null);
  const [exchangeStatus, setExchangeStatus] = useState<'idle' | 'exchanging' | 'done'>('idle');
  const [exchangeError, setExchangeError] = useState<string | null>(null);

  const webHref =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : null;
  const fromUrl = parseOAuthCallbackParams(webHref ?? linkingUrl);

  const code =
    (typeof params.code === 'string' && params.code.trim()) || fromUrl.code || null;
  const tokenHash =
    (typeof params.token_hash === 'string' && params.token_hash.trim()) ||
    fromUrl.tokenHash ||
    null;
  const tokenType =
    (typeof params.type === 'string' && params.type.trim()) || fromUrl.type || 'magiclink';
  const accessToken = fromUrl.accessToken;
  const refreshToken = fromUrl.refreshToken;
  const oauthError =
    (typeof params.error_description === 'string' && params.error_description.trim()) ||
    (typeof params.error === 'string' && params.error.trim()) ||
    fromUrl.error ||
    null;

  const callbackKey = code
    ? `code:${code}`
    : accessToken && refreshToken
      ? `tokens:${accessToken.slice(0, 16)}`
      : tokenHash
        ? `hash:${tokenHash}`
        : null;

  useEffect(() => {
    if (oauthError) {
      clearWebCallbackQuery();
      return;
    }

    if (!callbackKey) {
      if (session || handledKeyRef.current) return;
      const timer = setTimeout(() => {
        if (!handledKeyRef.current) {
          setExchangeError('Sign-in callback did not receive a verification token or code.');
        }
      }, 1500);
      return () => clearTimeout(timer);
    }

    if (handledKeyRef.current === callbackKey) return;
    handledKeyRef.current = callbackKey;
    setExchangeStatus('exchanging');

    let active = true;
    const finishPromise = code
      ? exchangeOAuthCode(code)
      : accessToken && refreshToken
        ? setSessionFromTokens(accessToken, refreshToken)
        : tokenHash
          ? verifyEmailTokenHash(
              tokenHash,
              tokenType === 'signup' || tokenType === 'recovery' || tokenType === 'email'
                ? tokenType
                : 'magiclink',
            )
          : Promise.reject(new Error('Missing callback credentials.'));

    void finishPromise
      .then(async () => {
        clearWebCallbackQuery();
        await refreshProfile().catch(() => {});
        if (!active) return;
        setExchangeStatus('done');
      })
      .catch((err) => {
        clearWebCallbackQuery();
        if (!active) return;
        setExchangeStatus('idle');
        setExchangeError(
          err instanceof Error ? err.message : 'Unable to finish sign-in.',
        );
      });

    return () => {
      active = false;
    };
  }, [
    accessToken,
    callbackKey,
    code,
    oauthError,
    refreshProfile,
    refreshToken,
    session,
    tokenHash,
    tokenType,
  ]);

  const errorMessage = oauthError
    ? formatAuthErrorMessage(new Error(oauthError), oauthError)
    : exchangeError;

  useEffect(() => {
    if (errorMessage || initializing || profileLoading || !session) return;
    if (exchangeStatus === 'exchanging') return;
    if (callbackKey && exchangeStatus !== 'done') return;

    router.replace(profile ? '/(tabs)' : '/(onboarding)');
  }, [
    callbackKey,
    errorMessage,
    exchangeStatus,
    initializing,
    profile,
    profileLoading,
    router,
    session,
  ]);

  if (errorMessage) {
    return (
      <View style={styles.center}>
        <AuraRankBackdrop variant="app" />
        <SystemCard accent="crimson" style={styles.card}>
          <SystemWindowHeader title="Sign-In Interrupted" tone="crimson" />
          <Text style={styles.title}>Sign-In Failed</Text>
          <Text style={styles.body}>{errorMessage}</Text>
          <SystemButton
            label={session ? 'Return to App' : 'Back to Sign In'}
            onPress={() => {
              clearWebCallbackQuery();
              router.replace(session ? (profile ? '/(tabs)' : '/(onboarding)') : '/(auth)/sign-in');
            }}
          />
        </SystemCard>
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <AuraRankBackdrop variant="app" />
      <ActivityIndicator size="large" color={colors.systemBlueBright} />
      <Text style={styles.loadingText}>Completing Sign-In...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.bgPrimary,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    width: '100%',
    maxWidth: 420,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
  },
  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
});
