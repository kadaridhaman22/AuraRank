import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, spacing } from '@/src/theme/tokens';

export type SystemCardAccent = 'none' | 'cyan' | 'cobalt' | 'crimson' | 'amber';

interface SystemCardProps extends ViewProps {
  accent?: SystemCardAccent;
  /** Optional stagger delay (ms) for card entrance. */
  delayMs?: number;
}

const ACCENT_BORDER: Record<SystemCardAccent, string> = {
  none: colors.borderSubtle,
  cyan: 'rgba(90, 200, 250, 0.28)',
  cobalt: 'rgba(10, 132, 255, 0.28)',
  crimson: 'rgba(255, 55, 95, 0.34)',
  amber: 'rgba(255, 159, 10, 0.32)',
};

/**
 * Apple-style grouped dark surface card with squircle corners, subtle hairline
 * border, and smooth spring-like entrance.
 */
export function SystemCard({
  accent = 'none',
  delayMs = 0,
  style,
  children,
  ...rest
}: SystemCardProps) {
  const reducedMotion = useReducedMotion();
  const entrance = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      entrance.value = 1;
      return;
    }
    const timing = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    entrance.value = delayMs > 0 ? withDelay(delayMs, timing) : timing;
  }, [delayMs, entrance, reducedMotion]);

  const cardEntranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: (1 - entrance.value) * 6 }],
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        { borderColor: ACCENT_BORDER[accent] },
        cardEntranceStyle,
        style,
      ]}
      {...rest}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Clean iOS-style section header bar inside a card with optional right-aligned badge.
 */
export function SystemWindowHeader({
  title,
  tone = 'cyan',
  rightSlot,
}: {
  title: string;
  tone?: 'cyan' | 'amber' | 'crimson' | 'emerald';
  rightSlot?: React.ReactNode;
}) {
  const accentColor = {
    cyan: colors.textSecondary,
    amber: colors.amber,
    crimson: colors.crimsonBright,
    emerald: colors.emerald,
  }[tone];

  return (
    <View style={styles.windowHeaderWrap}>
      <View style={styles.windowHeaderTop}>
        <Text style={[styles.windowTitle, { color: accentColor }]} numberOfLines={1}>
          {title}
        </Text>
        {rightSlot}
      </View>
      <View style={styles.windowRule} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg + 2,
    gap: spacing.md,
  },
  windowHeaderWrap: {
    gap: spacing.sm,
  },
  windowHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  windowTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  windowRule: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    backgroundColor: colors.borderSubtle,
  },
});
