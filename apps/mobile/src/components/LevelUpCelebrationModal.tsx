import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { RankBadge, SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { useCelebration } from '@/src/hooks/useCelebration';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

const SPARKLE_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

function CelebrationSpark({ angleDeg, triggerId }: { angleDeg: number; triggerId: string }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      (angleDeg % 90) * 2,
      withTiming(1, { duration: 1050, easing: Easing.out(Easing.cubic) }),
    );
  }, [angleDeg, progress, reducedMotion, triggerId]);

  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * 118;
  const dy = Math.sin(rad) * 118;
  const isGold = angleDeg % 60 === 0;

  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.7 ? progress.value * 1.4 : Math.max(0, (1 - progress.value) * 3.3),
    transform: [
      { translateX: dx * progress.value },
      { translateY: dy * progress.value },
      { scale: 0.6 + (1 - progress.value) * 0.7 },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.spark,
        { backgroundColor: isGold ? colors.gold : colors.cyanBright },
        style,
      ]}
    />
  );
}

export function LevelUpCelebrationModal() {
  const { celebration, dismissCelebration } = useCelebration();
  const reducedMotion = useReducedMotion();

  const cardScale = useSharedValue(0.84);
  const cardOpacity = useSharedValue(0);
  const ringScale = useSharedValue(0.8);
  const ringOpacity = useSharedValue(0.8);
  const badgePop = useSharedValue(0.7);

  useEffect(() => {
    if (!celebration) return;
    if (reducedMotion) {
      cardScale.value = 1;
      cardOpacity.value = 1;
      ringScale.value = 1;
      ringOpacity.value = 0.25;
      badgePop.value = 1;
      return;
    }

    cardScale.value = 0.84;
    cardOpacity.value = 0;
    badgePop.value = 0.65;
    ringScale.value = 0.75;
    ringOpacity.value = 0.85;

    cardOpacity.value = withTiming(1, { duration: 220 });
    cardScale.value = withSpring(1, { damping: 16, stiffness: 240 });
    badgePop.value = withDelay(90, withSpring(1, { damping: 12, stiffness: 260 }));

    ringScale.value = withRepeat(
      withSequence(
        withTiming(1.55, { duration: 1400, easing: Easing.out(Easing.cubic) }),
        withTiming(0.75, { duration: 0 }),
      ),
      -1,
      false,
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1400, easing: Easing.out(Easing.quad) }),
        withTiming(0.75, { duration: 0 }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(ringScale);
      cancelAnimation(ringOpacity);
    };
  }, [badgePop, cardOpacity, cardScale, celebration, reducedMotion, ringOpacity, ringScale]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const ringAnimStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const badgeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgePop.value }],
  }));

  if (!celebration) return null;

  const rankPromoted =
    Boolean(celebration.previousRank && celebration.newRank) &&
    celebration.previousRank !== celebration.newRank;

  const headline =
    celebration.kind === 'companion'
      ? `${celebration.companionName ?? 'Companion'} Leveled Up!`
      : 'Congratulations! Level Up';

  const subtitle =
    celebration.greetingMessage ??
    (celebration.kind === 'companion'
      ? `Great training, ${celebration.username}! Your companion grew stronger.`
      : `Outstanding discipline, ${celebration.username}. Your AuraRank just climbed!`);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={dismissCelebration}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissCelebration} />

        <Animated.View style={[styles.card, cardAnimStyle]}>
          <View style={styles.burstStage}>
            <Animated.View pointerEvents="none" style={[styles.pulseRing, ringAnimStyle]} />
            {SPARKLE_ANGLES.map((angle) => (
              <CelebrationSpark key={angle} angleDeg={angle} triggerId={celebration.id} />
            ))}
            <Animated.View style={[styles.trophyCircle, badgeAnimStyle]}>
              <Ionicons name="sparkles" size={38} color={colors.gold} />
            </Animated.View>
          </View>

          <SystemTag
            label={celebration.kind === 'companion' ? 'Companion Growth' : 'Milestone Reached'}
            tone="amber"
          />

          <Text style={styles.title}>{headline}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.levelPill}>
            <Text style={styles.levelFrom}>Lv. {celebration.previousLevel}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.cyanBright} />
            <Text style={styles.levelTo}>Lv. {celebration.newLevel}</Text>
          </View>

          {rankPromoted && celebration.newRank ? (
            <View style={styles.rankPromotionRow}>
              <Text style={styles.rankPromoLabel}>Rank Promotion</Text>
              <RankBadge tier={celebration.newRank} />
            </View>
          ) : null}

          <View style={styles.actionWrap}>
            <SystemButton label="Continue" onPress={dismissCelebration} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surfaceCard,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 214, 10, 0.35)',
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  burstStage: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  pulseRing: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.gold,
  },
  spark: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  trophyCircle: {
    width: 82,
    height: 82,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 214, 10, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 214, 10, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  levelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 2,
  },
  levelFrom: {
    ...typography.h3,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  levelTo: {
    ...typography.h1,
    fontSize: 28,
    color: colors.gold,
    fontVariant: ['tabular-nums'],
  },
  rankPromotionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rankPromoLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  actionWrap: {
    width: '100%',
    marginTop: spacing.xs,
  },
});
