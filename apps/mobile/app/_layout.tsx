import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import 'react-native-reanimated';

import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { ConfigErrorScreen } from '@/src/features/auth/ConfigErrorScreen';
import { AuthProvider, useAuth } from '@/src/hooks/useAuthSession';
import { WorkoutSessionProvider } from '@/src/hooks/useWorkoutSession';
import { colors, spacing, typography } from '@/src/theme/tokens';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

const AuraRankNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.crimson,
    background: colors.bgPrimary,
    card: colors.bgSecondary,
    text: colors.textPrimary,
    border: colors.borderSubtle,
    notification: colors.crimsonBright,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <ThemeProvider value={AuraRankNavTheme}>
      <StatusBar style="light" />
      <AuthProvider>
        <WorkoutSessionProvider>
          <AuthGate />
        </WorkoutSessionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function AuthGate() {
  const router = useRouter();
  const segments = useSegments();
  const {
    session,
    profile,
    initializing,
    profileLoading,
    configError,
    profileError,
    pendingPasswordSetup,
    refreshProfile,
    signOut,
  } = useAuth();

  useEffect(() => {
    if (configError || initializing || profileLoading || profileError || pendingPasswordSetup) return;

    const topSegment = segments[0];
    const inAuthGroup = topSegment === '(auth)';
    const inOnboardingGroup = topSegment === '(onboarding)';

    if (!session) {
      if (!inAuthGroup) {
        router.replace('/(auth)/sign-in');
      }
      return;
    }

    if (!profile) {
      if (!inOnboardingGroup) {
        router.replace('/(onboarding)');
      }
      return;
    }

    if (inAuthGroup || inOnboardingGroup) {
      router.replace('/(tabs)');
    }
  }, [
    configError,
    initializing,
    pendingPasswordSetup,
    profile,
    profileError,
    profileLoading,
    router,
    segments,
    session,
  ]);

  if (configError) {
    return <ConfigErrorScreen message={configError} />;
  }

  if (initializing || (session && profileLoading && !profile)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.crimsonBright} />
        <Text style={styles.loadingText}>Connecting to AuraRank System...</Text>
      </View>
    );
  }

  if (session && profileError && !profile) {
    return (
      <View style={styles.center}>
        <SystemCard accent="crimson" style={styles.errorCard}>
          <Text style={styles.errorTitle}>Unable to Load Hunter Profile</Text>
          <Text style={styles.errorBody}>{profileError}</Text>
          <SystemButton label="Retry" onPress={refreshProfile} />
          <SystemButton label="Sign Out" variant="secondary" onPress={signOut} />
        </SystemCard>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgPrimary } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="ranking" />
      <Stack.Screen name="share" />
      <Stack.Screen name="workout/active" />
      <Stack.Screen name="workout/custom" />
      <Stack.Screen name="workout/[id]" />
      <Stack.Screen name="workout/summary" />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
    letterSpacing: 0.8,
  },
  errorCard: {
    width: '100%',
  },
  errorTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
