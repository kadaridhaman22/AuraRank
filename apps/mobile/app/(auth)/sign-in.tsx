import React, { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { SystemTag } from '@/src/components/SystemBadge';
import { signInWithEmail, signInWithGooglePKCE } from '@/src/features/auth/authService';
import { colors, spacing, typography } from '@/src/theme/tokens';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailSignIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setOauthLoading(true);
    try {
      await signInWithGooglePKCE();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setOauthLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.hero}>
        <SystemTag label="AURARANK SYSTEM" tone="crimson" />
        <Text style={styles.title}>Enter the Gate</Text>
        <Text style={styles.subtitle}>
          Sign in to sync your workouts, quests, and hunter progression.
        </Text>
      </View>

      <SystemCard accent="crimson">
        <SystemInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="hunter@example.com"
        />
        <SystemInput
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <SystemButton
          label="Sign In"
          onPress={handleEmailSignIn}
          loading={loading}
        />
        <SystemButton
          label="Continue with Google"
          variant="secondary"
          onPress={handleGoogleSignIn}
          loading={oauthLoading}
        />
      </SystemCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>New hunter?</Text>
        <Link href="/(auth)/sign-up" style={styles.link}>
          Create an account
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: spacing.xl, gap: spacing.sm },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
  error: { ...typography.caption, color: colors.crimsonBright },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingTop: spacing.sm,
  },
  footerText: { ...typography.body, color: colors.textSecondary },
  link: { ...typography.body, color: colors.crimsonBright, fontWeight: '700' },
});
