import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radii, spacing } from '@/src/theme/tokens';

interface SystemCardProps extends ViewProps {
  accent?: 'none' | 'crimson' | 'cyan' | 'amber';
}

export function SystemCard({
  accent = 'none',
  style,
  children,
  ...rest
}: SystemCardProps) {
  return (
    <View
      style={[
        styles.card,
        accent === 'crimson' && styles.accentCrimson,
        accent === 'cyan' && styles.accentCyan,
        accent === 'amber' && styles.accentAmber,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.lg,
    gap: spacing.md,
  },
  accentCrimson: {
    borderColor: colors.crimson,
  },
  accentCyan: {
    borderColor: colors.cyan,
  },
  accentAmber: {
    borderColor: colors.amber,
  },
});
