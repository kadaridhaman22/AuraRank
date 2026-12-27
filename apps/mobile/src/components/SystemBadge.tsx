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
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
      ]}
    >
      <Text numberOfLines={1} style={[styles.text, { color: palette.text }]}>
        {label ?? `${tier}-Rank`}
      </Text>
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
    neutral: { bg: colors.surfaceElevated, border: colors.borderSubtle, text: colors.textSecondary },
    crimson: { bg: colors.crimsonMuted, border: 'rgba(255, 55, 95, 0.35)', text: colors.crimsonBright },
    amber: { bg: colors.amberMuted, border: 'rgba(255, 159, 10, 0.35)', text: colors.amber },
    emerald: { bg: colors.emeraldMuted, border: 'rgba(48, 209, 88, 0.35)', text: colors.emerald },
    cyan: { bg: colors.cyanMuted, border: 'rgba(90, 200, 250, 0.32)', text: colors.cyanBright },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: toneMap.bg, borderColor: toneMap.border }]}>
      <Text numberOfLines={1} style={[styles.text, { color: toneMap.text }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 3,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
