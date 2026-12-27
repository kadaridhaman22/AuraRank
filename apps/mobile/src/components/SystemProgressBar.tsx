import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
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
  fillColor = colors.systemBlueBright,
}: SystemProgressBarProps) {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const reducedMotion = useReducedMotion();
  const animatedProgress = useSharedValue(reducedMotion ? clamped : 0);

  useEffect(() => {
    if (reducedMotion) {
      animatedProgress.value = clamped;
      return;
    }
    animatedProgress.value = withTiming(clamped, {
      duration: 380,
      easing: Easing.out(Easing.cubic),
    });
  }, [animatedProgress, clamped, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(animatedProgress.value * 1000) / 10}%` as `${number}%`,
  }));

  return (
    <View style={styles.container}>
      {(label || valueText) && (
        <View style={styles.header}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {valueText ? <Text style={styles.value}>{valueText}</Text> : null}
        </View>
      )}
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: fillColor },
            fillStyle,
          ]}
        />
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
    fontWeight: '600',
  },
  value: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 7,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.full,
  },
});
