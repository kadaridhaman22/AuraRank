import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { useRouter } from 'expo-router';
import { classifyBodyweight } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemInput } from '@/src/components/SystemInput';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import {
  fetchLinkedAccountSummary,
  linkEmailAndPassword,
  linkOAuthIdentity,
  requestLinkPhone,
  verifyLinkPhone,
  type LinkedAccountSummary,
  type OAuthProvider,
} from '@/src/features/auth/authService';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function ProfileScreen() {
  const router = useRouter();
  const { session, profile, refreshSession, signOut } = useAuth();
  const [summary, setSummary] = useState<LinkedAccountSummary>({
    isAnonymous:
      Boolean(session?.user.is_anonymous) &&
      (session?.user.identities?.length ?? 0) === 0 &&
      !session?.user.email?.trim() &&
      !session?.user.phone?.trim(),
    email: session?.user.email ?? null,
    phone: session?.user.phone ?? null,
    providers: Array.from(new Set((session?.user.identities ?? []).map((id) => id.provider))),
    identities: session?.user.identities ?? [],
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);

  const [showPhoneForm, setShowPhoneForm] = useState(false);
  const [phoneInput, setPhoneInput] = useState('+91');
  const [showPhoneOtpInput, setShowPhoneOtpInput] = useState(false);
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState<string | null>(null);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');

  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const sessionUserId = session?.user.id ?? null;
  const sessionUserIdRef = useRef<string | null>(sessionUserId);
  const summaryReqSeqRef = useRef(0);

  const buildSnapshotSummary = useCallback((user?: User | null): LinkedAccountSummary => ({
    isAnonymous:
      Boolean(user?.is_anonymous) &&
      (user?.identities?.length ?? 0) === 0 &&
      !user?.email?.trim() &&
      !user?.phone?.trim(),
    email: user?.email ?? null,
    phone: user?.phone ?? null,
    providers: Array.from(new Set((user?.identities ?? []).map((id) => id.provider))),
    identities: user?.identities ?? [],
  }), []);

  useEffect(() => {
    sessionUserIdRef.current = sessionUserId;
    summaryReqSeqRef.current += 1;
    setSummary(buildSnapshotSummary(session?.user));
    setLinkError(null);
    setLinkNotice(null);
    setBusyAction(null);
    setShowPhoneForm(false);
    setPhoneInput('+91');
    setShowPhoneOtpInput(false);
    setPhoneOtpSentTo(null);
    setPhoneOtpCode('');
    setShowEmailForm(false);
    setEmailInput('');
    setPasswordInput('');
  }, [buildSnapshotSummary, session?.user, sessionUserId]);

  const reloadAccountSummary = useCallback(async () => {
    const targetUserId = sessionUserIdRef.current;
    if (!targetUserId) return;
    const reqSeq = ++summaryReqSeqRef.current;
    try {
      const next = await fetchLinkedAccountSummary(session?.user);
      if (reqSeq !== summaryReqSeqRef.current || targetUserId !== sessionUserIdRef.current) {
        return;
      }
      setSummary(next);
    } catch {
      // Fall back to current session snapshot if offline
    }
  }, [session?.user]);

  useEffect(() => {
    void reloadAccountSummary();
  }, [reloadAccountSummary]);

  if (!profile) return null;

  const hasGoogle = summary.providers.includes('google');
  const hasGithub = summary.providers.includes('github');

  const handleLinkOAuth = async (provider: OAuthProvider) => {
    setLinkError(null);
    setLinkNotice(null);
    setBusyAction(provider);
    try {
      const linked = await linkOAuthIdentity(provider);
      if (linked) {
        await refreshSession();
        await reloadAccountSummary();
        setLinkNotice(`${capitalizeLabel(provider)} account connected.`);
      }
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : `Unable to connect ${provider}.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendPhoneLink = async () => {
    setLinkError(null);
    setLinkNotice(null);
    setBusyAction('phone');
    try {
      const { phone } = await requestLinkPhone(phoneInput);
      setPhoneOtpSentTo(phone);
      setShowPhoneOtpInput(true);
      setLinkNotice(`Verification code sent to ${phone}.`);
    } catch (err) {
      setPhoneOtpSentTo(null);
      setShowPhoneOtpInput(false);
      setLinkError(err instanceof Error ? err.message : 'Unable to send mobile verification.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyPhoneLink = async () => {
    const targetPhone = phoneOtpSentTo ?? phoneInput;
    setLinkError(null);
    setLinkNotice(null);
    setBusyAction('phone');
    try {
      await verifyLinkPhone(targetPhone, phoneOtpCode);
      await refreshSession();
      await reloadAccountSummary();
      setShowPhoneForm(false);
      setShowPhoneOtpInput(false);
      setPhoneOtpSentTo(null);
      setPhoneOtpCode('');
      setPhoneInput('+91');
      setLinkNotice('Mobile number connected to your account.');
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Unable to verify mobile number.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLinkEmail = async () => {
    setLinkError(null);
    setLinkNotice(null);
    setBusyAction('email');
    try {
      await linkEmailAndPassword(emailInput, passwordInput);
      await refreshSession();
      await reloadAccountSummary();
      setShowEmailForm(false);
      setEmailInput('');
      setPasswordInput('');
      setLinkNotice('Email backup saved. Check your inbox if email verification is enabled.');
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Unable to save email backup.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOut = () => {
    if (!summary.isAnonymous) {
      void signOut();
      return;
    }
    Alert.alert(
      'Unlinked Device Account',
      'Your progress is currently saved only to this device session. Link Google, GitHub, email, or a mobile number first so you do not lose your account.',
      [
        { text: 'Stay Signed In', style: 'cancel' },
        {
          text: 'Sign Out Anyway',
          style: 'destructive',
          onPress: () => {
            void signOut();
          },
        },
      ],
    );
  };

  const contactLabel =
    summary.email ??
    summary.phone ??
    (summary.isAnonymous ? 'Device-only session (not linked yet)' : 'Connected account');

  return (
    <ScreenContainer>
      <SystemCard accent="crimson">
        <View style={styles.row}>
          <View style={styles.identityCol}>
            <Text style={styles.eyebrow}>HUNTER LICENSE</Text>
            <Text style={styles.username}>{profile.username}</Text>
            <Text style={styles.email}>{contactLabel}</Text>
          </View>
          <RankBadge tier={profile.rank_tier} />
        </View>
      </SystemCard>

      <SystemCard accent={summary.isAnonymous ? 'amber' : 'none'}>
        <View style={styles.row}>
          <Text style={styles.cardHeading}>Account Protection</Text>
          <SystemTag
            label={summary.isAnonymous ? 'DEVICE ONLY' : 'PROTECTED'}
            tone={summary.isAnonymous ? 'amber' : 'emerald'}
          />
        </View>
        <Text style={styles.protectionCopy}>
          {summary.isAnonymous
            ? 'Connect Google, GitHub, your mobile number, or email to protect your hunter progress across devices.'
            : 'Your hunter account is linked. You can connect additional backup sign-in methods below.'}
        </Text>

        <View style={styles.providerRow}>
          <View style={styles.providerMeta}>
            <Text style={styles.k}>Google</Text>
            <Text style={styles.providerSub}>
              {hasGoogle ? 'Connected for 1-tap recovery' : 'Not connected'}
            </Text>
          </View>
          {hasGoogle ? (
            <SystemTag label="Connected" tone="emerald" />
          ) : (
            <SystemButton
              label="Connect"
              variant="secondary"
              loading={busyAction === 'google'}
              disabled={busyAction !== null && busyAction !== 'google'}
              onPress={() => void handleLinkOAuth('google')}
              style={styles.compactBtn}
            />
          )}
        </View>

        <View style={styles.providerRow}>
          <View style={styles.providerMeta}>
            <Text style={styles.k}>GitHub</Text>
            <Text style={styles.providerSub}>
              {hasGithub ? 'Connected for 1-tap recovery' : 'Not connected'}
            </Text>
          </View>
          {hasGithub ? (
            <SystemTag label="Connected" tone="emerald" />
          ) : (
            <SystemButton
              label="Connect"
              variant="secondary"
              loading={busyAction === 'github'}
              disabled={busyAction !== null && busyAction !== 'github'}
              onPress={() => void handleLinkOAuth('github')}
              style={styles.compactBtn}
            />
          )}
        </View>

        <View style={styles.providerRow}>
          <View style={styles.providerMeta}>
            <Text style={styles.k}>Mobile Number</Text>
            <Text style={styles.providerSub}>
              {summary.phone ? summary.phone : 'Not connected'}
            </Text>
          </View>
          {summary.phone ? (
            <SystemTag label="Verified" tone="emerald" />
          ) : (
            <SystemButton
              label={showPhoneForm ? 'Close' : 'Add'}
              variant="secondary"
              disabled={busyAction !== null}
              onPress={() => {
                setShowPhoneForm((prev) => !prev);
                setLinkError(null);
              }}
              style={styles.compactBtn}
            />
          )}
        </View>

        {showPhoneForm && !summary.phone ? (
          <View style={styles.inlineForm}>
            <SystemInput
              label="Mobile Number (Default +91, Editable)"
              value={phoneInput}
              onChangeText={(txt) => {
                setPhoneInput(txt);
                if (phoneOtpSentTo) {
                  setPhoneOtpSentTo(null);
                  setPhoneOtpCode('');
                }
              }}
              keyboardType="phone-pad"
              autoCapitalize="none"
              placeholder="+919876543210"
            />
            <SystemButton
              label={phoneOtpSentTo ? 'Resend Verification OTP' : 'Send Verification OTP'}
              variant="secondary"
              loading={busyAction === 'phone' && !phoneOtpCode.trim()}
              disabled={busyAction !== null && busyAction !== 'phone'}
              onPress={() => void handleSendPhoneLink()}
            />
            {showPhoneOtpInput && phoneOtpSentTo ? (
              <>
                <SystemInput
                  label="Enter OTP Verification Code"
                  value={phoneOtpCode}
                  onChangeText={setPhoneOtpCode}
                  keyboardType="number-pad"
                  placeholder="123456"
                />
                <SystemButton
                  label="Verify & Connect Number"
                  loading={busyAction === 'phone' && Boolean(phoneOtpCode.trim())}
                  disabled={busyAction !== null && busyAction !== 'phone'}
                  onPress={() => void handleVerifyPhoneLink()}
                />
              </>
            ) : null}
          </View>
        ) : null}

        <View style={styles.providerRow}>
          <View style={styles.providerMeta}>
            <Text style={styles.k}>Email Backup</Text>
            <Text style={styles.providerSub}>
              {summary.email ? summary.email : 'Not connected'}
            </Text>
          </View>
          {summary.email ? (
            <SystemTag label="Connected" tone="emerald" />
          ) : (
            <SystemButton
              label={showEmailForm ? 'Close' : 'Add'}
              variant="secondary"
              disabled={busyAction !== null}
              onPress={() => {
                setShowEmailForm((prev) => !prev);
                setLinkError(null);
              }}
              style={styles.compactBtn}
            />
          )}
        </View>

        {showEmailForm && !summary.email ? (
          <View style={styles.inlineForm}>
            <SystemInput
              label="Email Address"
              value={emailInput}
              onChangeText={setEmailInput}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="hunter@example.com"
            />
            <SystemInput
              label="Account Password"
              value={passwordInput}
              onChangeText={setPasswordInput}
              secureTextEntry
              placeholder="Min 6 characters"
            />
            <SystemButton
              label="Save Email & Password"
              loading={busyAction === 'email'}
              disabled={busyAction !== null && busyAction !== 'email'}
              onPress={() => void handleLinkEmail()}
            />
          </View>
        ) : null}

        {linkError ? <Text style={styles.error}>{linkError}</Text> : null}
        {linkNotice ? <Text style={styles.notice}>{linkNotice}</Text> : null}
      </SystemCard>

      <SystemCard>
        <Text style={styles.cardHeading}>Training Profile</Text>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Bodyweight</Text>
          <Text style={styles.v}>
            {profile.bodyweight_kg
              ? `${profile.bodyweight_kg} kg (${classifyBodyweight(profile.bodyweight_kg).rangeLabel})`
              : 'Not calibrated'}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Experience</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.experience_level)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Primary Goal</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.primary_goal)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Environment</Text>
          <Text style={styles.v}>{capitalizeLabel(profile.training_environment)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Weekly Target</Text>
          <Text style={styles.v}>{profile.weekly_target} workouts / week</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Streak Freezes</Text>
          <Text style={styles.v}>{profile.streak_freezes}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Training Shards</Text>
          <Text style={styles.v}>{formatNumber(profile.training_shards)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Timezone</Text>
          <Text style={styles.v}>{profile.timezone}</Text>
        </View>
        <SystemButton
          label="Calibrate Weight, Split & Hero Rank"
          variant="secondary"
          onPress={() => router.push('/ranking')}
        />
      </SystemCard>

      <SystemButton label="Sign Out" variant="secondary" onPress={handleSignOut} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  identityCol: { flex: 1 },
  eyebrow: { ...typography.label, color: colors.crimsonBright },
  username: { ...typography.h1, color: colors.textPrimary },
  email: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  cardHeading: { ...typography.label, color: colors.textSecondary },
  protectionCopy: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  providerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  providerMeta: { flex: 1, gap: 2 },
  providerSub: { ...typography.caption, color: colors.textMuted },
  compactBtn: { minHeight: 38, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  inlineForm: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  k: { ...typography.body, color: colors.textSecondary },
  v: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  error: { ...typography.caption, color: colors.crimsonBright },
  notice: { ...typography.caption, color: colors.emerald, lineHeight: 18 },
});
