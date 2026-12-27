import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { classifyBodyweight } from '@aurarank/core';
import { ScreenContainer } from '@/src/components/ScreenContainer';
import { SystemButton } from '@/src/components/SystemButton';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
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
import { updateProfileSettings } from '@/src/services/supabase/api';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors, spacing, typography } from '@/src/theme/tokens';
import { confirmAction } from '@/src/utilities/confirmAction';
import { capitalizeLabel, formatNumber } from '@/src/utilities/format';

export function ProfileScreen() {
  const { session } = useAuth();
  return <ProfileScreenForSession key={session?.user.id ?? 'signed-out'} />;
}

function ProfileScreenForSession() {
  const router = useRouter();
  const { session, profile, refreshProfile, refreshSession, signOut } = useAuth();
  const sessionUser = session?.user ?? null;
  const [summary, setSummary] = useState<LinkedAccountSummary>({
    isAnonymous:
      Boolean(sessionUser?.is_anonymous) &&
      (sessionUser?.identities?.length ?? 0) === 0 &&
      !sessionUser?.email?.trim() &&
      !sessionUser?.phone?.trim(),
    email: sessionUser?.email ?? null,
    phone: sessionUser?.phone ?? null,
    providers: Array.from(new Set((sessionUser?.identities ?? []).map((id) => id.provider))),
    identities: sessionUser?.identities ?? [],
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
  const [editingTraining, setEditingTraining] = useState(false);
  const [trainingSaving, setTrainingSaving] = useState(false);
  const [trainingError, setTrainingError] = useState<string | null>(null);
  const [trainingDraft, setTrainingDraft] = useState({ weeklyTarget: '', experienceLevel: '', primaryGoal: '', trainingEnvironment: '', bodyweightKg: '', heightCm: '' });

  const sessionUserId = sessionUser?.id ?? null;
  const sessionUserIdRef = useRef<string | null>(sessionUserId);
  const summaryReqSeqRef = useRef(0);

  useEffect(() => {
    sessionUserIdRef.current = sessionUserId;
  }, [sessionUserId]);

  const reloadAccountSummary = useCallback(async () => {
    const targetUserId = sessionUserIdRef.current;
    if (!targetUserId) return;
    const reqSeq = ++summaryReqSeqRef.current;
    try {
      const next = await fetchLinkedAccountSummary(sessionUser);
      if (reqSeq !== summaryReqSeqRef.current || targetUserId !== sessionUserIdRef.current) {
        return;
      }
      setSummary(next);
    } catch {
      // Fall back to current session snapshot if offline
    }
  }, [sessionUser]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return reloadAccountSummary();
    });
    return () => {
      active = false;
    };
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
    confirmAction({
      title: 'Unlinked Device Account',
      message:
        'Your progress is currently saved only to this device session. Link Google, GitHub, email, or a mobile number first so you do not lose your account.',
      confirmLabel: 'Sign Out Anyway',
      cancelLabel: 'Stay Signed In',
      destructive: true,
      onConfirm: () => signOut(),
    });
  };

  const startTrainingEdit = () => {
    setTrainingDraft({
      weeklyTarget: String(profile.weekly_target),
      experienceLevel: profile.experience_level,
      primaryGoal: profile.primary_goal,
      trainingEnvironment: profile.training_environment,
      bodyweightKg: profile.bodyweight_kg == null ? '' : String(profile.bodyweight_kg),
      heightCm: profile.height_cm == null ? '' : String(profile.height_cm),
    });
    setTrainingError(null);
    setEditingTraining(true);
  };

  const saveTrainingSettings = async () => {
    const weeklyTarget = Number(trainingDraft.weeklyTarget);
    const bodyweightKg = trainingDraft.bodyweightKg.trim() ? Number(trainingDraft.bodyweightKg) : null;
    const heightCm = trainingDraft.heightCm.trim() ? Number(trainingDraft.heightCm) : null;
    if (!Number.isInteger(weeklyTarget) || weeklyTarget < 1 || weeklyTarget > 7) {
      setTrainingError('Weekly target must be a whole number from 1 to 7.');
      return;
    }
    if (bodyweightKg !== null && (!Number.isFinite(bodyweightKg) || bodyweightKg < 25 || bodyweightKg > 350)) {
      setTrainingError('Bodyweight must be between 25 and 350 kg, or blank.');
      return;
    }
    if (heightCm !== null && (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250)) {
      setTrainingError('Height must be between 100 and 250 cm, or blank.');
      return;
    }

    setTrainingError(null);
    setTrainingSaving(true);
    try {
      await updateProfileSettings({
        p_weekly_target: weeklyTarget,
        p_experience_level: trainingDraft.experienceLevel as typeof profile.experience_level,
        p_primary_goal: trainingDraft.primaryGoal as typeof profile.primary_goal,
        p_training_environment: trainingDraft.trainingEnvironment as typeof profile.training_environment,
        p_bodyweight_kg: bodyweightKg,
        p_height_cm: heightCm,
      });
      await refreshProfile();
      setEditingTraining(false);
    } catch (err) {
      setTrainingError(err instanceof Error ? err.message : 'Unable to save training settings.');
    } finally {
      setTrainingSaving(false);
    }
  };

  const contactLabel =
    summary.email ??
    summary.phone ??
    (summary.isAnonymous ? 'Device-only session (not linked yet)' : 'Connected account');

  return (
    <ScreenContainer>
      <SystemCard accent="cyan">
        <SystemWindowHeader
          title="Account"
          tone="cyan"
          rightSlot={<RankBadge tier={profile.rank_tier} />}
        />
        <View style={styles.row}>
          <View style={styles.identityCol}>
            <Text style={styles.username}>{profile.username}</Text>
            <Text style={styles.email}>{contactLabel}</Text>
          </View>
          <SystemTag label={`LV. ${profile.account_level}`} tone="cyan" />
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
        <View style={styles.row}>
          <Text style={styles.cardHeading}>Training Profile</Text>
          <SystemButton
            label={editingTraining ? 'Cancel' : 'Edit'}
            variant="secondary"
            disabled={trainingSaving}
            onPress={() => editingTraining ? setEditingTraining(false) : startTrainingEdit()}
            style={styles.compactBtn}
          />
        </View>
        {editingTraining ? (
          <View style={styles.trainingEditor}>
            <TrainingChoice label="Experience" value={trainingDraft.experienceLevel} options={['beginner', 'intermediate', 'advanced']} onChange={(value) => setTrainingDraft((draft) => ({ ...draft, experienceLevel: value }))} />
            <TrainingChoice label="Primary Goal" value={trainingDraft.primaryGoal} options={['strength', 'hypertrophy', 'fat_loss', 'endurance', 'general_fitness']} onChange={(value) => setTrainingDraft((draft) => ({ ...draft, primaryGoal: value }))} />
            <TrainingChoice label="Environment" value={trainingDraft.trainingEnvironment} options={['gym', 'home', 'both']} onChange={(value) => setTrainingDraft((draft) => ({ ...draft, trainingEnvironment: value }))} />
            <SystemInput label="Weekly Target (1–7 workouts)" value={trainingDraft.weeklyTarget} onChangeText={(value) => setTrainingDraft((draft) => ({ ...draft, weeklyTarget: value }))} keyboardType="number-pad" />
            <SystemInput label="Bodyweight in kg (optional)" value={trainingDraft.bodyweightKg} onChangeText={(value) => setTrainingDraft((draft) => ({ ...draft, bodyweightKg: value }))} keyboardType="decimal-pad" placeholder="Leave blank to keep current value" />
            <SystemInput label="Height in cm (optional)" value={trainingDraft.heightCm} onChangeText={(value) => setTrainingDraft((draft) => ({ ...draft, heightCm: value }))} keyboardType="decimal-pad" placeholder="Leave blank to keep current value" />
            {trainingError ? <Text style={styles.error}>{trainingError}</Text> : null}
            <SystemButton label="Save Training Settings" loading={trainingSaving} disabled={trainingSaving} onPress={() => void saveTrainingSettings()} />
          </View>
        ) : null}
        <View style={styles.kvRow}>
          <Text style={styles.k}>Bodyweight</Text>
          <Text style={styles.v}>
            {profile.bodyweight_kg
              ? `${profile.bodyweight_kg} kg (${classifyBodyweight(profile.bodyweight_kg).rangeLabel})`
              : 'Not calibrated'}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.k}>Height</Text>
          <Text style={styles.v}>{profile.height_cm == null ? 'Not set' : `${profile.height_cm} cm`}</Text>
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
          <Text style={styles.k}>Timezone (read-only)</Text>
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

function TrainingChoice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.choiceGroup}>
      <Text style={styles.k}>{label}</Text>
      <View style={styles.choiceWrap}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              style={[styles.choice, selected && styles.choiceSelected]}
            >
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>
                {capitalizeLabel(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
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
  trainingEditor: { gap: spacing.md, paddingVertical: spacing.sm },
  choiceGroup: { gap: spacing.xs },
  choiceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surfaceElevated,
  },
  choiceSelected: { borderColor: colors.cyan, backgroundColor: colors.systemBlue },
  choiceText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  choiceTextSelected: { color: colors.textOnAccent },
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
