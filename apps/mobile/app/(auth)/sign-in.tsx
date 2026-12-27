import React, { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { AuthPosterBackdrop } from '@/src/features/auth/AuthPosterBackdrop';
import {
  sendEmailOtp,
  sendPhoneOtp,
  setAccountPassword,
  signInWithEmail,
  signInWithGooglePKCE,
  signInWithPhonePassword,
  verifyEmailOtp,
  verifyPhoneOtp,
} from '@/src/features/auth/authService';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

type SignInMethod = 'phone' | 'email';
type EmailSubMode = 'password' | 'forgot_otp' | 'forgot_reset';
type PhoneSubMode = 'otp' | 'otp_verify' | 'otp_password' | 'password';

export default function SignInScreen() {
  const { setPendingPasswordSetup, signOut } = useAuth();
  const [method, setMethod] = useState<SignInMethod>('email');

  // Phone state (default +91, editable)
  const [phoneSubMode, setPhoneSubMode] = useState<PhoneSubMode>('otp');
  const [phone, setPhone] = useState('+91');
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState<string | null>(null);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneResendCooldown, setPhoneResendCooldown] = useState(0);
  const [phonePassword, setPhonePassword] = useState('');
  const [phoneConfirmPassword, setPhoneConfirmPassword] = useState('');

  // Email state
  const [emailSubMode, setEmailSubMode] = useState<EmailSubMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailOtpSentTo, setEmailOtpSentTo] = useState<string | null>(null);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailResendCooldown, setEmailResendCooldown] = useState(0);
  const [newEmailPassword, setNewEmailPassword] = useState('');
  const [confirmEmailPassword, setConfirmEmailPassword] = useState('');

  const [busyAction, setBusyAction] = useState<'google' | 'phone' | 'email' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isBusy = busyAction !== null;

  useEffect(() => {
    return () => {
      setPendingPasswordSetup(false);
    };
  }, [setPendingPasswordSetup]);

  useEffect(() => {
    if (emailResendCooldown <= 0) return;
    const t = setTimeout(() => setEmailResendCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearTimeout(t);
  }, [emailResendCooldown]);

  useEffect(() => {
    if (phoneResendCooldown <= 0) return;
    const t = setTimeout(() => setPhoneResendCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearTimeout(t);
  }, [phoneResendCooldown]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setPendingPasswordSetup(false);
    setBusyAction('google');
    try {
      const result = await signInWithGooglePKCE();
      if (!result && Platform.OS !== 'web') {
        setNotice('Google sign-in was cancelled.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  // --- Phone OTP & Password Handlers ---
  const handleSendPhoneOtp = async () => {
    if (phoneResendCooldown > 0) return;
    setError(null);
    setNotice(null);
    setBusyAction('phone');
    try {
      const { phone: normalized } = await sendPhoneOtp(phone);
      setPhoneOtpSentTo(normalized);
      setPhoneOtpCode('');
      setPhoneSubMode('otp_verify');
      setPhoneResendCooldown(6);
      setNotice(`SMS verification code sent to ${normalized}.`);
    } catch (err) {
      // Never advance to code entry when sending failed
      setPhoneOtpSentTo(null);
      setPhoneSubMode('otp');
      setError(err instanceof Error ? err.message : 'Unable to send SMS OTP.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!phoneOtpSentTo) return;
    setError(null);
    setNotice(null);
    setBusyAction('phone');
    setPendingPasswordSetup(true);
    try {
      await verifyPhoneOtp(phoneOtpSentTo, phoneOtpCode);
      setPhoneSubMode('otp_password');
      setNotice('Mobile number verified. Set a password for faster sign-in next time, or skip.');
    } catch (err) {
      setPendingPasswordSetup(false);
      setError(err instanceof Error ? err.message : 'SMS verification failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSavePhonePassword = async () => {
    setError(null);
    if (phonePassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (phonePassword !== phoneConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusyAction('phone');
    try {
      await setAccountPassword(phonePassword);
      setPendingPasswordSetup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save password.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSkipPhonePassword = () => {
    setError(null);
    setPendingPasswordSetup(false);
  };

  const handlePhonePasswordSignIn = async () => {
    setError(null);
    setNotice(null);
    setPendingPasswordSetup(false);
    setBusyAction('phone');
    try {
      await signInWithPhonePassword(phone, phonePassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Phone sign-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  // --- Email Password & Forgot-Password OTP Handlers ---
  const handleEmailPasswordSignIn = async () => {
    setError(null);
    setNotice(null);
    setPendingPasswordSetup(false);
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setBusyAction('email');
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email sign-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendForgotEmailOtp = async () => {
    if (emailResendCooldown > 0) return;
    setError(null);
    setNotice(null);
    setBusyAction('email');
    try {
      const { email: normalized } = await sendEmailOtp(email, { shouldCreateUser: true });
      setEmailOtpSentTo(normalized);
      setEmailOtpCode('');
      setEmailResendCooldown(6);
      setNotice(
        `OTP / sign-in email sent to ${normalized}. Enter the 6-digit OTP below (or tap the link in your inbox).`,
      );
    } catch (err) {
      setEmailOtpSentTo(null);
      setError(err instanceof Error ? err.message : 'Unable to send sign-in email.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyForgotEmailOtp = async () => {
    if (!emailOtpSentTo) return;
    setError(null);
    setNotice(null);
    setBusyAction('email');
    setPendingPasswordSetup(true);
    try {
      await verifyEmailOtp(emailOtpSentTo, emailOtpCode);
      setEmailSubMode('forgot_reset');
      setNotice('Email verified. You can set a new password or continue straight to AuraRank.');
    } catch (err) {
      setPendingPasswordSetup(false);
      setError(err instanceof Error ? err.message : 'Email code verification failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveNewEmailPassword = async () => {
    setError(null);
    if (newEmailPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newEmailPassword !== confirmEmailPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusyAction('email');
    try {
      await setAccountPassword(newEmailPassword);
      setPendingPasswordSetup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleContinueWithoutReset = () => {
    setError(null);
    setPendingPasswordSetup(false);
  };

  const resetPhoneFlow = (nextMode: PhoneSubMode) => {
    setPendingPasswordSetup(false);
    setPhoneSubMode(nextMode);
    setPhoneOtpSentTo(null);
    setPhoneOtpCode('');
    setError(null);
    setNotice(null);
  };

  const switchMethod = (next: SignInMethod) => {
    setPendingPasswordSetup(false);
    setMethod(next);
    setError(null);
    setNotice(null);
  };

  return (
    <AuthPosterBackdrop>
      <View style={styles.hero}>
        <SystemTag label="AuraRank" tone="cyan" />
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.subtitle}>
          Track workouts, level up companions, and climb your strength rank.
        </Text>
      </View>

      {/* Primary OAuth Card */}
      <SystemCard accent="cyan">
        <SystemButton
          label="Continue with Google"
          onPress={handleGoogleSignIn}
          loading={busyAction === 'google'}
          disabled={isBusy && busyAction !== 'google'}
        />
      </SystemCard>

      {/* Phone & Email Sign-In Card */}
      <SystemCard>
        <View style={styles.modeRow}>
          <Pressable
            onPress={() => switchMethod('email')}
            style={[styles.modeChip, method === 'email' && styles.modeChipActive]}
          >
            <Text style={[styles.modeText, method === 'email' && styles.modeTextActive]}>
              Email
            </Text>
          </Pressable>
          <Pressable
            onPress={() => switchMethod('phone')}
            style={[styles.modeChip, method === 'phone' && styles.modeChipActive]}
          >
            <Text style={[styles.modeText, method === 'phone' && styles.modeTextActive]}>
              Mobile Number
            </Text>
          </Pressable>
        </View>

        {method === 'phone' ? (
          <View style={styles.formGap}>
            {phoneSubMode === 'otp_password' ? (
              <>
                <Text style={styles.stepTitle}>Optional: Set a Password</Text>
                <Text style={styles.stepHint}>
                  Your number ({phoneOtpSentTo}) is verified. Set a password to sign in later
                  without waiting for an SMS code, or skip for now.
                </Text>
                <SystemInput
                  label="Create Password"
                  value={phonePassword}
                  onChangeText={setPhonePassword}
                  secureTextEntry
                  placeholder="Min 6 characters"
                />
                <SystemInput
                  label="Confirm Password"
                  value={phoneConfirmPassword}
                  onChangeText={setPhoneConfirmPassword}
                  secureTextEntry
                  placeholder="Re-enter password"
                />
                <SystemButton
                  label="Save Password & Enter"
                  onPress={handleSavePhonePassword}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                />
                <SystemButton
                  label="Skip for Now"
                  variant="ghost"
                  onPress={handleSkipPhonePassword}
                  disabled={isBusy}
                />
                <SystemButton
                  label="Use Different Account"
                  variant="ghost"
                  onPress={() => {
                    void signOut().then(() => resetPhoneFlow('otp'));
                  }}
                  disabled={isBusy}
                />
              </>
            ) : phoneSubMode === 'otp_verify' && phoneOtpSentTo ? (
              <>
                <Text style={styles.stepTitle}>Verify SMS Code</Text>
                <Text style={styles.stepHint}>Sent to {phoneOtpSentTo}</Text>
                <SystemInput
                  label="SMS Verification Code"
                  value={phoneOtpCode}
                  onChangeText={setPhoneOtpCode}
                  keyboardType="number-pad"
                  placeholder="123456"
                />
                <SystemButton
                  label="Verify Code"
                  onPress={handleVerifyPhoneOtp}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                />
                <View style={styles.inlineActions}>
                  <SystemButton
                    label={
                      phoneResendCooldown > 0
                        ? `Resend (${phoneResendCooldown}s)`
                        : 'Resend Code'
                    }
                    variant="secondary"
                    onPress={handleSendPhoneOtp}
                    disabled={isBusy || phoneResendCooldown > 0}
                    style={styles.inlineBtn}
                  />
                  <SystemButton
                    label="Change Number"
                    variant="ghost"
                    onPress={() => resetPhoneFlow('otp')}
                    disabled={isBusy}
                    style={styles.inlineBtn}
                  />
                </View>
              </>
            ) : phoneSubMode === 'password' ? (
              <>
                <SystemInput
                  label="Mobile Number (Default +91, Editable)"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  placeholder="+919876543210"
                />
                <SystemInput
                  label="Password"
                  value={phonePassword}
                  onChangeText={setPhonePassword}
                  secureTextEntry
                  placeholder="••••••••"
                />
                <SystemButton
                  label="Sign In with Phone & Password"
                  onPress={handlePhonePasswordSignIn}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                />
                <SystemButton
                  label="Sign in with SMS OTP instead"
                  variant="ghost"
                  onPress={() => resetPhoneFlow('otp')}
                  disabled={isBusy}
                />
              </>
            ) : (
              <>
                <SystemInput
                  label="Mobile Number (Default +91, Editable)"
                  value={phone}
                  onChangeText={(txt) => {
                    setPhone(txt);
                    if (phoneOtpSentTo) setPhoneOtpSentTo(null);
                  }}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  placeholder="+919876543210"
                />
                <SystemButton
                  label={
                    phoneResendCooldown > 0
                      ? `Wait ${phoneResendCooldown}s`
                      : 'Send SMS OTP'
                  }
                  onPress={handleSendPhoneOtp}
                  loading={busyAction === 'phone'}
                  disabled={(isBusy && busyAction !== 'phone') || phoneResendCooldown > 0}
                />
                <SystemButton
                  label="Sign in with password"
                  variant="ghost"
                  onPress={() => resetPhoneFlow('password')}
                  disabled={isBusy}
                />
              </>
            )}
          </View>
        ) : (
          <View style={styles.formGap}>
            {emailSubMode === 'forgot_reset' ? (
              <>
                <Text style={styles.stepTitle}>Reset Your Password</Text>
                <Text style={styles.stepHint}>
                  Verified {emailOtpSentTo}. Create a new password or continue to AuraRank.
                </Text>
                <SystemInput
                  label="New Password"
                  value={newEmailPassword}
                  onChangeText={setNewEmailPassword}
                  secureTextEntry
                  placeholder="Min 6 characters"
                />
                <SystemInput
                  label="Confirm Password"
                  value={confirmEmailPassword}
                  onChangeText={setConfirmEmailPassword}
                  secureTextEntry
                  placeholder="Re-enter password"
                />
                <SystemButton
                  label="Save Password & Enter"
                  onPress={handleSaveNewEmailPassword}
                  loading={busyAction === 'email'}
                  disabled={isBusy && busyAction !== 'email'}
                />
                <SystemButton
                  label="Continue Without Changing Password"
                  variant="ghost"
                  onPress={handleContinueWithoutReset}
                  disabled={isBusy}
                />
              </>
            ) : emailSubMode === 'forgot_otp' ? (
              <>
                <Text style={styles.stepTitle}>Sign In via Email Link or Code</Text>
                <Text style={styles.stepHint}>
                  Enter your email to receive a one-tap sign-in link in your inbox (or a 6-digit
                  code if enabled).
                </Text>
                <SystemInput
                  label="Email"
                  value={email}
                  onChangeText={(txt) => {
                    setEmail(txt);
                    if (emailOtpSentTo) {
                      setEmailOtpSentTo(null);
                      setEmailOtpCode('');
                    }
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="hunter@example.com"
                />
                {emailOtpSentTo ? (
                  <>
                    <SystemInput
                      label="6-Digit OTP Code"
                      value={emailOtpCode}
                      onChangeText={setEmailOtpCode}
                      keyboardType="number-pad"
                      placeholder="123456"
                    />
                    <SystemButton
                      label="Verify OTP & Sign In / Reset Password"
                      onPress={handleVerifyForgotEmailOtp}
                      loading={busyAction === 'email'}
                      disabled={(isBusy && busyAction !== 'email') || emailOtpCode.trim().length < 6}
                    />
                    <SystemButton
                      label={
                        emailResendCooldown > 0
                          ? `Resend OTP (${emailResendCooldown}s)`
                          : 'Resend OTP / Email'
                      }
                      variant="secondary"
                      onPress={handleSendForgotEmailOtp}
                      disabled={isBusy || emailResendCooldown > 0}
                    />
                  </>
                ) : (
                  <SystemButton
                    label={
                      emailResendCooldown > 0
                        ? `Wait ${emailResendCooldown}s before resending`
                        : 'Send Sign-In Email'
                    }
                    onPress={handleSendForgotEmailOtp}
                    loading={busyAction === 'email'}
                    disabled={(isBusy && busyAction !== 'email') || emailResendCooldown > 0}
                  />
                )}
                <SystemButton
                  label="Back to Email + Password"
                  variant="ghost"
                  onPress={() => {
                    setEmailSubMode('password');
                    setEmailOtpSentTo(null);
                    setEmailOtpCode('');
                    setError(null);
                    setNotice(null);
                  }}
                  disabled={isBusy}
                />
              </>
            ) : (
              <>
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
                <SystemButton
                  label="Sign In with Email"
                  onPress={handleEmailPasswordSignIn}
                  loading={busyAction === 'email'}
                  disabled={isBusy && busyAction !== 'email'}
                />
                <SystemButton
                  label="Forgot password? Use email code"
                  variant="ghost"
                  onPress={() => {
                    setEmailSubMode('forgot_otp');
                    setEmailOtpSentTo(null);
                    setEmailOtpCode('');
                    setError(null);
                    setNotice(null);
                  }}
                  disabled={isBusy}
                />
              </>
            )}
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </SystemCard>

      <View style={styles.footer}>
        <Text style={styles.footerText}>New to AuraRank?</Text>
        <Link href="/(auth)/sign-up" style={styles.link}>
          Create an account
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
    fontSize: 32,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeChip: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceInput,
    alignItems: 'center',
  },
  modeChipActive: {
    backgroundColor: colors.systemBlueMuted,
    borderColor: colors.cyan,
  },
  modeText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  modeTextActive: {
    color: colors.textPrimary,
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
  inlineActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineBtn: {
    flex: 1,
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
    color: colors.cyanBright,
    fontWeight: '700',
  },
});
