import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radii, spacing } from '@/src/theme/tokens';

interface SystemCardProps extends ViewProps {
  accent?: 'none' | 'crimson' | 'cyan' | 'amber';
}

const ACCENT_PALETTE = {
  none: {
    border: colors.borderSubtle,
    corner: colors.borderStrong,
    shadow: 'transparent',
  },
  crimson: {
    border: colors.borderSubtle,
    corner: colors.crimsonBright,
    shadow: colors.crimsonBright,
  },
  cyan: {
    border: colors.borderSubtle,
    corner: colors.cyan,
    shadow: colors.cyan,
  },
  amber: {
    border: colors.borderSubtle,
    corner: colors.amber,
    shadow: colors.amber,
  },
} as const;

export function SystemCard({
  accent = 'none',
  style,
  children,
  ...rest
}: SystemCardProps) {
  const palette = ACCENT_PALETTE[accent];

  return (
    <View
      style={[
        styles.card,
        { borderColor: palette.border },
        accent !== 'none' && {
          shadowColor: palette.shadow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.12,
          shadowRadius: 14,
          elevation: 6,
        },
        style,
      ]}
      {...rest}
    >
      <View pointerEvents="none" style={[styles.accentLine, { backgroundColor: palette.corner, opacity: accent === 'none' ? 0 : 1 }]} />
      <View pointerEvents="none" style={styles.topSheen} />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerTL, { borderColor: palette.corner }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerTR, { borderColor: palette.corner }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerBL, { borderColor: palette.corner }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerBR, { borderColor: palette.corner }]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    backgroundColor: colors.surfaceCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    height: 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    height: 1,
    backgroundColor: colors.highlightTop,
  },
  corner: {
    position: 'absolute',
    width: 10,
    height: 10,
    opacity: 0.78,
  },
  cornerTL: {
    top: 6,
    left: 6,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderTopLeftRadius: 3,
  },
  cornerTR: {
    top: 6,
    right: 6,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    borderTopRightRadius: 3,
  },
  cornerBL: {
    bottom: 6,
    left: 6,
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
    borderBottomLeftRadius: 3,
  },
  cornerBR: {
    bottom: 6,
    right: 6,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomRightRadius: 3,
  },
});
