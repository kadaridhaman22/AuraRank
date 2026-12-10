import React, { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemInput } from '@/src/components/SystemInput';
import { AuthPosterBackdrop, animeBlue } from '@/src/features/auth/AuthPosterBackdrop';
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
import { radii, spacing, typography } from '@/src/theme/tokens';

type SignInMethod = 'phone' | 'email';
type EmailSubMode = 'password' | 'forgot_otp' | 'forgot_reset';
type PhoneSubMode = 'otp' | 'otp_verify' | 'otp_password' | 'password';

export default function SignInScreen() {
  const { setPendingPasswordSetup, signOut } = useAuth();
  const [method, setMethod] = useState<SignInMethod>('phone');

  // Phone state (default +91, editable)
  const [phoneSubMode, setPhoneSubMode] = useState<PhoneSubMode>('otp');
  const [phone, setPhone] = useState('+91');
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState<string | null>(null);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phonePassword, setPhonePassword] = useState('');
  const [phoneConfirmPassword, setPhoneConfirmPassword] = useState('');

  // Email state
  const [emailSubMode, setEmailSubMode] = useState<EmailSubMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailOtpSentTo, setEmailOtpSentTo] = useState<string | null>(null);
  const [emailOtpCode, setEmailOtpCode] = useState('');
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

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setPendingPasswordSetup(false);
    setBusyAction('google');
    try {
      await signInWithGooglePKCE();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  // --- Phone OTP & Password Handlers ---
  const handleSendPhoneOtp = async () => {
    setError(null);
    setNotice(null);
    setBusyAction('phone');
    try {
      const { phone: normalized } = await sendPhoneOtp(phone);
      setPhoneOtpSentTo(normalized);
      setPhoneOtpCode('');
      setPhoneSubMode('otp_verify');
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
    setError(null);
    setNotice(null);
    setBusyAction('email');
    try {
      const { email: normalized } = await sendEmailOtp(email, { shouldCreateUser: false });
      setEmailOtpSentTo(normalized);
      setEmailOtpCode('');
      setNotice(`Login verification code sent to ${normalized}.`);
    } catch (err) {
      setEmailOtpSentTo(null);
      setError(err instanceof Error ? err.message : 'Unable to send email code.');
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
      {/* Anime System Header */}
      <View style={styles.hero}>
        <View style={styles.systemPill}>
          <Text style={styles.systemPillText}>SYSTEM GATE · SEASON 01</Text>
        </View>
        <Text style={styles.title}>Enter the Gate</Text>
        <Text style={styles.subtitle}>
          Sign in with Google, Mobile Number, or Email. Hunter Username is your in-app display name
          only.
        </Text>
      </View>

      {/* Primary OAuth Card */}
      <View style={styles.cardAccent}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>Hunter Gateway</Text>
          <View style={styles.blueBadge}>
            <Text style={styles.blueBadgeText}>PKCE SECURE</Text>
          </View>
        </View>
        <SystemButton
          label="Continue with Google"
          onPress={handleGoogleSignIn}
          loading={busyAction === 'google'}
          disabled={isBusy && busyAction !== 'google'}
          style={styles.primaryBlueBtn}
        />
      </View>

      {/* Phone & Email Sign-In Card */}
      <View style={styles.card}>
        <View style={styles.modeRow}>
          <Pressable
            onPress={() => switchMethod('phone')}
            style={[styles.modeChip, method === 'phone' && styles.modeChipActive]}
          >
            <Text style={[styles.modeText, method === 'phone' && styles.modeTextActive]}>
              Mobile Number
            </Text>
          </Pressable>
          <Pressable
            onPress={() => switchMethod('email')}
            style={[styles.modeChip, method === 'email' && styles.modeChipActive]}
          >
            <Text style={[styles.modeText, method === 'email' && styles.modeTextActive]}>
              Email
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
                  style={styles.blueInput}
                />
                <SystemInput
                  label="Confirm Password"
                  value={phoneConfirmPassword}
                  onChangeText={setPhoneConfirmPassword}
                  secureTextEntry
                  placeholder="Re-enter password"
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Save Password & Enter"
                  onPress={handleSavePhonePassword}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                  style={styles.primaryBlueBtn}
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
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Verify Code"
                  onPress={handleVerifyPhoneOtp}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                  style={styles.primaryBlueBtn}
                />
                <View style={styles.inlineActions}>
                  <SystemButton
                    label="Resend Code"
                    variant="secondary"
                    onPress={handleSendPhoneOtp}
                    disabled={isBusy}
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
                  style={styles.blueInput}
                />
                <SystemInput
                  label="Password"
                  value={phonePassword}
                  onChangeText={setPhonePassword}
                  secureTextEntry
                  placeholder="••••••••"
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Sign In with Phone & Password"
                  onPress={handlePhonePasswordSignIn}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                  style={styles.primaryBlueBtn}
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
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Send SMS OTP"
                  onPress={handleSendPhoneOtp}
                  loading={busyAction === 'phone'}
                  disabled={isBusy && busyAction !== 'phone'}
                  style={styles.primaryBlueBtn}
                />
                <SystemButton
                  label="Already set a phone password? Sign in"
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
                  style={styles.blueInput}
                />
                <SystemInput
                  label="Confirm Password"
                  value={confirmEmailPassword}
                  onChangeText={setConfirmEmailPassword}
                  secureTextEntry
                  placeholder="Re-enter password"
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Save Password & Enter"
                  onPress={handleSaveNewEmailPassword}
                  loading={busyAction === 'email'}
                  disabled={isBusy && busyAction !== 'email'}
                  style={styles.primaryBlueBtn}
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
                <Text style={styles.stepTitle}>Sign In with Email Code</Text>
                <Text style={styles.stepHint}>
                  Enter your registered email to receive a one-time login code.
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
                  style={styles.blueInput}
                />
                {emailOtpSentTo ? (
                  <>
                    <SystemInput
                      label="Email Verification Code"
                      value={emailOtpCode}
                      onChangeText={setEmailOtpCode}
                      keyboardType="number-pad"
                      placeholder="123456"
                      style={styles.blueInput}
                    />
                    <SystemButton
                      label="Verify Email Code"
                      onPress={handleVerifyForgotEmailOtp}
                      loading={busyAction === 'email'}
                      disabled={isBusy && busyAction !== 'email'}
                      style={styles.primaryBlueBtn}
                    />
                    <SystemButton
                      label="Resend Code"
                      variant="secondary"
                      onPress={handleSendForgotEmailOtp}
                      disabled={isBusy}
                    />
                  </>
                ) : (
                  <SystemButton
                    label="Send Email Code"
                    onPress={handleSendForgotEmailOtp}
                    loading={busyAction === 'email'}
                    disabled={isBusy && busyAction !== 'email'}
                    style={styles.primaryBlueBtn}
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
                  style={styles.blueInput}
                />
                <SystemInput
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                  style={styles.blueInput}
                />
                <SystemButton
                  label="Sign In with Email"
                  onPress={handleEmailPasswordSignIn}
                  loading={busyAction === 'email'}
                  disabled={isBusy && busyAction !== 'email'}
                  style={styles.primaryBlueBtn}
                />
                <SystemButton
                  label="Forgot password? Sign in with email code"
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
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>New hunter?</Text>
        <Link href="/(auth)/sign-up" style={styles.link}>
          Verify email & create account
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
    fontSize: 32,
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
  card: {
    backgroundColor: animeBlue.cardBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: animeBlue.borderSubtle,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    ...typography.h3,
    color: animeBlue.textPrimary,
  },
  blueBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: animeBlue.primaryBorder,
    backgroundColor: animeBlue.cobaltMuted,
  },
  blueBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: animeBlue.textSecondary,
  },
  primaryBlueBtn: {
    backgroundColor: animeBlue.primary,
    borderColor: animeBlue.primaryBorder,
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
    borderColor: animeBlue.borderSubtle,
    backgroundColor: animeBlue.inputBg,
    alignItems: 'center',
  },
  modeChipActive: {
    backgroundColor: animeBlue.cobaltMuted,
    borderColor: animeBlue.borderGlow,
  },
  modeText: {
    ...typography.caption,
    color: animeBlue.textSecondary,
    fontWeight: '700',
  },
  modeTextActive: {
    color: animeBlue.textPrimary,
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
