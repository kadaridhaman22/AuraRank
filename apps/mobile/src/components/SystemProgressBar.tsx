import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

interface SystemProgressBarProps {
  label?: string;
  valueText?: string;
  progress: number; // 0..1
  fillColor?: string;
}

export function SystemProgressBar({
  label,
  valueText,
  progress,
  fillColor = colors.crimson,
}: SystemProgressBarProps) {
  const clamped = Math.min(Math.max(progress, 0), 1);

  return (
    <View style={styles.container}>
      {(label || valueText) && (
        <View style={styles.header}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {valueText ? <Text style={styles.value}>{valueText}</Text> : null}
        </View>
      )}
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(clamped * 100)}%`,
              backgroundColor: fillColor,
              shadowColor: fillColor,
            },
          ]}
        >
          <View style={styles.fillSheen} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs + 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    fontWeight: '700',
  },
  value: {
    ...typography.caption,
    color: colors.textPrimary,
    fontFamily: 'SpaceMono',
    fontSize: 11,
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 10,
    borderRadius: radii.full,
    backgroundColor: '#05070B',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.full,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 6,
    overflow: 'hidden',
  },
  fillSheen: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
});
