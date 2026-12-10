import React, { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemInput } from '@/src/components/SystemInput';
import { AuthPosterBackdrop, animeBlue } from '@/src/features/auth/AuthPosterBackdrop';
import {
  sendEmailOtp,
  setAccountPassword,
  verifyEmailOtp,
} from '@/src/features/auth/authService';
import { useAuth } from '@/src/hooks/useAuthSession';
import { radii, spacing, typography } from '@/src/theme/tokens';

type SignUpStep = 'email' | 'verify' | 'password';

export default function SignUpScreen() {
  const { setPendingPasswordSetup, signOut } = useAuth();
  const [step, setStep] = useState<SignUpStep>('email');
  const [email, setEmail] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      setPendingPasswordSetup(false);
    };
  }, [setPendingPasswordSetup]);

  const handleSendCode = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const { email: normalized } = await sendEmailOtp(email, { shouldCreateUser: true });
      setVerifiedEmail(normalized);
      setCode('');
      setStep('verify');
      setNotice(`Verification code sent to ${normalized}. Check your inbox.`);
    } catch (err) {
      // Never advance to code verification if sending failed
      setVerifiedEmail(null);
      setStep('email');
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    const target = verifiedEmail ?? email;
    setError(null);
    setNotice(null);
    setLoading(true);
    setPendingPasswordSetup(true);
    try {
      await verifyEmailOtp(target, code);
      setStep('password');
      setNotice('Email verified! Now create a password for your AuraRank account.');
    } catch (err) {
      setPendingPasswordSetup(false);
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePassword = async () => {
    setError(null);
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
      await setAccountPassword(password);
      setPendingPasswordSetup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPosterBackdrop>
      <View style={styles.hero}>
        <View style={styles.systemPill}>
          <Text style={styles.systemPillText}>NEW RECRUIT · STEP {step === 'email' ? '1' : step === 'verify' ? '2' : '3'} OF 3</Text>
        </View>
        <Text style={styles.title}>Create Hunter Account</Text>
        <Text style={styles.subtitle}>
          Verify your email with a one-time code, then create your account password.
        </Text>
      </View>

      <View style={styles.cardAccent}>
        {step === 'email' ? (
          <View style={styles.formGap}>
            <SystemInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="hunter@example.com"
              style={styles.blueInput}
            />
            <SystemButton
              label="Send Verification Code"
              onPress={handleSendCode}
              loading={loading}
              style={styles.primaryBlueBtn}
            />
          </View>
        ) : step === 'verify' ? (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>Enter Inbox Code</Text>
            <Text style={styles.stepHint}>
              We sent a one-time verification code to {verifiedEmail}.
            </Text>
            <SystemInput
              label="Verification Code"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              placeholder="123456"
              style={styles.blueInput}
            />
            <SystemButton
              label="Verify Email Code"
              onPress={handleVerifyCode}
              loading={loading}
              style={styles.primaryBlueBtn}
            />
            <View style={styles.inlineActions}>
              <SystemButton
                label="Resend Code"
                variant="secondary"
                onPress={handleSendCode}
                disabled={loading}
                style={styles.inlineBtn}
              />
              <SystemButton
                label="Change Email"
                variant="ghost"
                onPress={() => {
                  setStep('email');
                  setVerifiedEmail(null);
                  setCode('');
                  setError(null);
                  setNotice(null);
                }}
                disabled={loading}
                style={styles.inlineBtn}
              />
            </View>
          </View>
        ) : (
          <View style={styles.formGap}>
            <Text style={styles.stepTitle}>Create Password</Text>
            <Text style={styles.stepHint}>
              Email {verifiedEmail} is confirmed. Set your password to finish registration.
            </Text>
            <SystemInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Min 6 characters"
              style={styles.blueInput}
            />
            <SystemInput
              label="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Re-enter password"
              style={styles.blueInput}
            />
            <SystemButton
              label="Save Password & Continue"
              onPress={handleCreatePassword}
              loading={loading}
              style={styles.primaryBlueBtn}
            />
            <SystemButton
              label="Cancel & Switch Account"
              variant="ghost"
              onPress={() => {
                void signOut().then(() => {
                  setStep('email');
                  setVerifiedEmail(null);
                  setCode('');
                  setPassword('');
                  setConfirmPassword('');
                });
              }}
              disabled={loading}
            />
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </View>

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
  systemPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: animeBlue.cyan,
    backgroundColor: animeBlue.cyanMuted,
  },
  systemPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: animeBlue.cyan,
  },
  title: {
    ...typography.h1,
    fontSize: 30,
    color: animeBlue.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: animeBlue.textSecondary,
  },
  cardAccent: {
    backgroundColor: animeBlue.cardElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: animeBlue.borderGlow,
    padding: spacing.lg,
    gap: spacing.md,
  },
  formGap: {
    gap: spacing.md,
  },
  stepTitle: {
    ...typography.h3,
    color: animeBlue.textPrimary,
  },
  stepHint: {
    ...typography.caption,
    color: animeBlue.textSecondary,
    lineHeight: 18,
  },
  blueInput: {
    backgroundColor: animeBlue.inputBg,
    borderColor: animeBlue.borderSubtle,
    color: animeBlue.textPrimary,
  },
  primaryBlueBtn: {
    backgroundColor: animeBlue.primary,
    borderColor: animeBlue.primaryBorder,
  },
  inlineActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineBtn: {
    flex: 1,
  },
  error: {
    ...typography.caption,
    color: animeBlue.danger,
    lineHeight: 18,
  },
  notice: {
    ...typography.caption,
    color: animeBlue.emerald,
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
    color: animeBlue.textSecondary,
  },
  link: {
    ...typography.body,
    color: animeBlue.cyan,
    fontWeight: '700',
  },
});
