import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getPendingSyncState, type ActiveWorkoutSession } from '@aurarank/core';
import { SystemButton } from '@/src/components/SystemButton';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

interface PendingSyncBannerProps {
  session: ActiveWorkoutSession | null;
  /** Shared submit flag from the workout session hook. */
  submitting: boolean;
  /** True while the unlock check is running. */
  unlocking: boolean;
  /** Error from the attempt that just failed on this screen, if any. */
  errorOverride?: string | null;
  /** Informational note, such as "already saved on the server". */
  notice?: string | null;
  onRetry: () => void;
  onUnlock: () => void;
}

/**
 * Persistent notice for a finished workout that has not reached the server yet.
 * Renders nothing when there is no frozen submission.
 * - Retry Sync re-sends the exact frozen payload with the same idempotency key.
 * - Unlock & Edit Sets clears the frozen payload and issues a new key, but only after
 *   confirming the server has not stored the old one.
 */
export function PendingSyncBanner({
  session,
  submitting,
  unlocking,
  errorOverride,
  notice,
  onRetry,
  onUnlock,
}: PendingSyncBannerProps) {
  const state = getPendingSyncState(session);
  if (!state) return null;

  const busy = submitting || state.inFlight;
  const error = errorOverride ?? state.lastError;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Text style={styles.title}>{busy ? 'Syncing workout…' : 'Workout not synced yet'}</Text>
      <Text style={styles.body}>
        {error ?? 'Your sets are saved on this device and stay locked until they sync.'}
      </Text>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <View style={styles.actions}>
        <View style={styles.actionCol}>
          <SystemButton
            label="Retry Sync"
            loading={busy}
            disabled={busy || unlocking}
            onPress={onRetry}
          />
        </View>
        <View style={styles.actionCol}>
          <SystemButton
            label="Unlock & Edit Sets"
            variant="secondary"
            loading={unlocking}
            disabled={busy || unlocking}
            onPress={onUnlock}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.amberMuted,
    borderWidth: 1,
    borderColor: colors.amber,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: { ...typography.h3, color: colors.amber },
  body: { ...typography.caption, color: colors.textSecondary },
  notice: { ...typography.caption, color: colors.cyan },
  actions: { flexDirection: 'row', gap: spacing.sm },
  actionCol: { flex: 1 },
});
