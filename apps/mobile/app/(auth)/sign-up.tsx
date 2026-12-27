import React, { useEffect, useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { AuthPosterBackdrop } from '@/src/features/auth/AuthPosterBackdrop';
import {
  ExistingAccountError,
  sendEmailOtp,
  setAccountPassword,
  signUpWithEmailPassword,
  verifyEmailOtp,
} from '@/src/features/auth/authService';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';

type SignUpMode =
  | 'form'
  | 'verify_new'
  | 'existing_account'
  | 'existing_verify'
  | 'existing_reset_password';

export default function SignUpScreen() {
  const router = useRouter();
  const { setPendingPasswordSetup } = useAuth();

  const [mode, setMode] = useState<SignUpMode>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [targetEmail, setTargetEmail] = useState<string | null>(null);
  const [existingIntent, setExistingIntent] = useState<'login' | 'reset_password'>('login');

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      setPendingPasswordSetup(false);
    };
  }, [setPendingPasswordSetup]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleSignUp = async () => {
    setError(null);
    setNotice(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await signUpWithEmailPassword(email, password);
      if (!res.session) {
        setTargetEmail(res.email);
        setMode('verify_new');
        setResendCooldown(6);
        setNotice(
          `Confirmation link sent to ${res.email}. Tap the confirmation link in your inbox (or enter the 6-digit code if shown).`,
        );
      }
    } catch (err) {
      if (err instanceof ExistingAccountError) {
        setTargetEmail(err.email);
        setMode('existing_account');
        setError(null);
        setNotice(
          `The email you entered (${err.email}) is already registered. This account already exists.`,
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create account.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendExistingOtp = async (intent: 'login' | 'reset_password') => {
    if (resendCooldown > 0) return;
    const recipient = targetEmail ?? email;
    setExistingIntent(intent);
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const { email: normalized } = await sendEmailOtp(recipient, { shouldCreateUser: false });
      setTargetEmail(normalized);
      setCode('');
      setMode('existing_verify');
      setResendCooldown(6);
      setNotice(
        intent === 'reset_password'
          ? `OTP / verification email sent to ${normalized}. Enter the 6-digit OTP (or tap the link) to change your password.`
          : `OTP / sign-in email sent to ${normalized}. Enter the 6-digit OTP (or tap the link) to sign in.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP to this email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyNewAccountCode = async () => {
    const recipient = targetEmail ?? email;
    setError(null);
    setLoading(true);
    try {
      await verifyEmailOtp(recipient, code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyExistingCode = async () => {
    const recipient = targetEmail ?? email;
    setError(null);
    setLoading(true);
    if (existingIntent === 'reset_password') {
      setPendingPasswordSetup(true);
    }
    try {
      await verifyEmailOtp(recipient, code);
      if (existingIntent === 'reset_password') {
        setMode('existing_reset_password');
        setNotice('Email verified. Enter your new password below.');
      }
    } catch (err) {
      setPendingPasswordSetup(false);
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewPassword = async () => {
    setError(null);
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await setAccountPassword(newPassword);
      setPendingPasswordSetup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendNewAccount = async () => {
    if (resendCooldown > 0) return;
    const recipient = targetEmail ?? email;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const { email: normalized } = await sendEmailOtp(recipient, { shouldCreateUser: true });
      setResendCooldown(6);
      setNotice(`Verification email sent to ${normalized}. Check your inbox (and spam).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend email.');
    } finally {
      setLoading(false);
    }
  };

  const resetToForm = () => {
    setPendingPasswordSetup(false);
    setMode('form');
    setCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setError(null);
    setNotice(null);
  };

  return (
    <AuthPosterBackdrop>
      <View style={styles.hero}>
        <SystemTag
          label={
            mode === 'existing_account' || mode === 'existing_verify' || mode === 'existing_reset_password'
              ? 'Account Already Exists'
              : mode === 'verify_new'
                ? 'Verify Email'
                : 'New Account'
          }
          tone={mode === 'existing_account' ? 'amber' : 'cyan'}
        />
        <Text style={styles.title}>
          {mode === 'existing_account' || mode === 'existing_verify' || mode === 'existing_reset_password'
            ? 'This account already exists'
            : 'Create account'}
        </Text>
        <Text style={styles.subtitle}>
          {mode === 'existing_account'
            ? `The mail you entered (${targetEmail}) is already registered. Send an OTP to sign in or change your password.`
            : mode === 'existing_verify'
              ? `Verify ${targetEmail} using the OTP or link sent to your inbox.`
              : mode === 'existing_reset_password'
                ? `Create a new password for ${targetEmail}.`
                : 'Sign up with your email and password to sync workouts and companions across devices.'}
        </Text>
      </View>

      <SystemCard accent={mode === 'existing_account' ? 'amber' : 'cyan'}>
        <SystemWindowHeader
          title={
            mode === 'existing_account' || mode === 'existing_verify' || mode === 'existing_reset_password'
              ? 'Account Recovery & OTP'
              : 'Email Sign-Up'
          }
          tone={mode === 'existing_account' ? 'amber' : 'cyan'}
        />

        {mode === 'form' ? (
          <View style={styles.formGap}>
            <SystemInput
              label="Email Address"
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
            <SystemButton label="Create Account" onPress={handleSignUp} loading={loading} />
          </View>
        ) : mode === 'existing_account' ? (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>Already Registered: {targetEmail}</Text>
            <Text style={styles.stepHint}>
              Choose an option below to send an OTP to your mail:
            </Text>
            <SystemButton
              label={
                resendCooldown > 0
                  ? `Wait ${resendCooldown}s`
                  : 'Send OTP to Email to Sign In'
              }
              onPress={() => handleSendExistingOtp('login')}
              loading={loading && existingIntent === 'login'}
              disabled={loading || resendCooldown > 0}
            />
            <SystemButton
              label={
                resendCooldown > 0
                  ? `Wait ${resendCooldown}s`
                  : 'Change Password by Sending OTP'
              }
              variant="secondary"
              onPress={() => handleSendExistingOtp('reset_password')}
              loading={loading && existingIntent === 'reset_password'}
              disabled={loading || resendCooldown > 0}
            />
            <SystemButton
              label="Sign In with Existing Password"
              variant="ghost"
              onPress={() => router.replace('/(auth)/sign-in')}
              disabled={loading}
            />
            <SystemButton
              label="Use a Different Email"
              variant="ghost"
              onPress={resetToForm}
              disabled={loading}
            />
          </View>
        ) : mode === 'existing_verify' ? (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>
              {existingIntent === 'reset_password'
                ? 'Verify OTP to Change Password'
                : 'Verify OTP to Sign In'}
            </Text>
            <SystemInput
              label="Email OTP Code"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              placeholder="123456"
            />
            <SystemButton
              label={
                existingIntent === 'reset_password'
                  ? 'Verify OTP & Change Password'
                  : 'Verify OTP & Sign In'
              }
              onPress={handleVerifyExistingCode}
              loading={loading}
              disabled={code.trim().length < 6}
            />
            <SystemButton
              label={
                resendCooldown > 0
                  ? `Resend OTP (${resendCooldown}s)`
                  : 'Resend OTP to Email'
              }
              variant="secondary"
              onPress={() => handleSendExistingOtp(existingIntent)}
              disabled={loading || resendCooldown > 0}
            />
            <SystemButton
              label="Back"
              variant="ghost"
              onPress={() => setMode('existing_account')}
              disabled={loading}
            />
          </View>
        ) : mode === 'existing_reset_password' ? (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>Set New Password</Text>
            <SystemInput
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="Min 6 characters"
            />
            <SystemInput
              label="Confirm New Password"
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              secureTextEntry
              placeholder="Re-enter new password"
            />
            <SystemButton
              label="Save New Password & Enter"
              onPress={handleSaveNewPassword}
              loading={loading}
            />
          </View>
        ) : (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>Confirm {targetEmail}</Text>
            <Text style={styles.stepHint}>
              Tap the confirmation link sent to your email, or enter the 6-digit OTP code below if
              your inbox shows one.
            </Text>
            <SystemInput
              label="Email OTP Code"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              placeholder="123456"
            />
            <SystemButton
              label="Verify OTP"
              onPress={handleVerifyNewAccountCode}
              loading={loading}
              disabled={code.trim().length < 6}
            />
            <SystemButton
              label={resendCooldown > 0 ? `Resend Email (${resendCooldown}s)` : 'Resend OTP / Email'}
              variant="secondary"
              onPress={handleResendNewAccount}
              disabled={loading || resendCooldown > 0}
            />
            <SystemButton
              label="Use Different Email"
              variant="ghost"
              onPress={resetToForm}
              disabled={loading}
            />
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </SystemCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already registered?</Text>
        <Link href="/(auth)/sign-in" style={styles.link}>
          Sign in
        </Link>
      </View>
    </AuthPosterBackdrop>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.h1,
    fontSize: 30,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  formGap: {
    gap: spacing.md,
  },
  stepTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  stepHint: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  error: {
    ...typography.caption,
    color: colors.crimsonBright,
    lineHeight: 18,
  },
  notice: {
    ...typography.caption,
    color: colors.emerald,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingTop: spacing.xs,
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  link: {
    ...typography.body,
    color: colors.systemBlueBright,
    fontWeight: '700',
  },
});
