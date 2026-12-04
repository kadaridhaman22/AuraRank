import React, { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { SystemTag } from '@/src/components/SystemBadge';
import { signUpWithEmail } from '@/src/features/auth/authService';
import { colors, spacing, typography } from '@/src/theme/tokens';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSignUp = async () => {
    setError(null);
    setNotice(null);

    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const data = await signUpWithEmail(email, password);
      if (!data.session) {
        setNotice('Account created. Check your email inbox to confirm your address before signing in.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-up failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.hero}>
        <SystemTag label="NEW RECRUIT" tone="cyan" />
        <Text style={styles.title}>Create Hunter Account</Text>
        <Text style={styles.subtitle}>
          Register with email to start your fitness progression.
        </Text>
      </View>

      <SystemCard>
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
          placeholder="Min 6 characters"
        />
        <SystemInput
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          placeholder="Re-enter password"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <SystemButton label="Create Account" onPress={handleSignUp} loading={loading} />
      </SystemCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already registered?</Text>
        <Link href="/(auth)/sign-in" style={styles.link}>
          Sign in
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
  notice: { ...typography.caption, color: colors.emerald, lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingTop: spacing.sm,
  },
  footerText: { ...typography.body, color: colors.textSecondary },
  link: { ...typography.body, color: colors.crimsonBright, fontWeight: '700' },
});
