import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RankTier } from '@aurarank/core';
import { colors, radii, rankColors, spacing } from '@/src/theme/tokens';

export function RankBadge({ tier, label }: { tier: RankTier; label?: string }) {
  const palette = rankColors[tier];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.text, { color: palette.text }]}>{label ?? `${tier}-RANK`}</Text>
    </View>
  );
}

export function SystemTag({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'crimson' | 'amber' | 'emerald' | 'cyan';
}) {
  const toneMap = {
    neutral: { bg: colors.surfaceElevated, border: colors.borderStrong, text: colors.textSecondary },
    crimson: { bg: colors.crimsonMuted, border: colors.crimson, text: colors.crimsonBright },
    amber: { bg: colors.amberMuted, border: colors.amber, text: colors.amber },
    emerald: { bg: colors.emeraldMuted, border: colors.emerald, text: colors.emerald },
    cyan: { bg: colors.cyanMuted, border: colors.cyan, text: colors.cyan },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: toneMap.bg, borderColor: toneMap.border }]}>
      <Text style={[styles.text, { color: toneMap.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
