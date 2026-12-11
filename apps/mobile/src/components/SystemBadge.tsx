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
        styles.rankGlow,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          shadowColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.sigil, { color: palette.text }]}>◆</Text>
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
      {tone !== 'neutral' ? (
        <View style={[styles.dot, { backgroundColor: toneMap.text }]} />
      ) : null}
      <Text style={[styles.text, { color: toneMap.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  rankGlow: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  sigil: {
    fontSize: 9,
    lineHeight: 12,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.full,
  },
  text: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    fontWeight: '400',
    letterSpacing: 0.65,
    textTransform: 'uppercase',
  },
});
