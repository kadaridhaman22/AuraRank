import React, { useEffect, useRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';
import { resolveCharacterStageAsset } from '@/src/features/characters/characterAssetRegistry';

const STAGE_AURA_ACCENT: Record<number, { border: string; glow: string }> = {
  1: { border: colors.cyan, glow: 'rgba(56, 189, 248, 0.24)' },
  2: { border: colors.amber, glow: 'rgba(245, 158, 11, 0.30)' },
  3: { border: colors.crimsonBright, glow: 'rgba(251, 55, 101, 0.34)' },
};

/**
 * Renders a companion stage portrait with subtle System-aura idle motion and
 * stage-change pop transitions. Set `animated={false}` for static captures or
 * blurred backdrop tiles.
 */
export function CharacterArtwork({
  characterName,
  stageNumber,
  stageTitle,
  assetKey,
  compact = false,
  blurRadius,
  hideStageOverlay = false,
  animated = true,
}: {
  characterName: string;
  stageNumber: number;
  stageTitle: string;
  assetKey?: string | null;
  compact?: boolean;
  blurRadius?: number;
  hideStageOverlay?: boolean;
  animated?: boolean;
}) {
  const resolution = resolveCharacterStageAsset(assetKey);
  const initial = characterName.trim().charAt(0).toUpperCase();
  const artworkSource = resolution.slot?.source ?? null;
  const reducedMotion = useReducedMotion();
  const shouldAnimate = animated && !reducedMotion;

  const auraPalette = STAGE_AURA_ACCENT[stageNumber] ?? STAGE_AURA_ACCENT[1];

  const floatProgress = useSharedValue(0);
  const auraPulse = useSharedValue(0.35);
  const transitionScale = useSharedValue(1);
  const flashOpacity = useSharedValue(0);
  const prevStageKeyRef = useRef(`${assetKey ?? ''}:${stageNumber}`);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(floatProgress);
      cancelAnimation(auraPulse);
      floatProgress.value = 0;
      auraPulse.value = 0.35;
      return;
    }

    const cycleMs = stageNumber >= 3 ? 2100 : stageNumber === 2 ? 2500 : 3000;
    floatProgress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: cycleMs, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: cycleMs, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );

    const pulseMin = stageNumber >= 3 ? 0.35 : 0.2;
    const pulseMax = stageNumber >= 3 ? 0.9 : stageNumber === 2 ? 0.72 : 0.52;
    auraPulse.value = withRepeat(
      withSequence(
        withTiming(pulseMax, { duration: cycleMs * 0.85, easing: Easing.inOut(Easing.quad) }),
        withTiming(pulseMin, { duration: cycleMs * 0.85, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(floatProgress);
      cancelAnimation(auraPulse);
    };
  }, [auraPulse, floatProgress, shouldAnimate, stageNumber]);

  useEffect(() => {
    const nextKey = `${assetKey ?? ''}:${stageNumber}`;
    if (prevStageKeyRef.current === nextKey) return;
    prevStageKeyRef.current = nextKey;

    if (!shouldAnimate) return;
    transitionScale.value = 1.07;
    transitionScale.value = withSpring(1, { damping: 14, stiffness: 180 });
    flashOpacity.value = 0.5;
    flashOpacity.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) });
  }, [assetKey, flashOpacity, shouldAnimate, stageNumber, transitionScale]);

  const portraitAnimatedStyle = useAnimatedStyle(() => {
    const floatLift = stageNumber >= 3 ? -3 : stageNumber === 2 ? -2.2 : -1.5;
    const baseScale = shouldAnimate ? 1.025 + floatProgress.value * 0.015 : 1;
    return {
      transform: [
        { translateY: floatProgress.value * floatLift },
        { scale: baseScale * transitionScale.value },
      ],
    };
  }, [shouldAnimate, stageNumber]);

  const auraFrameStyle = useAnimatedStyle(() => ({
    opacity: auraPulse.value,
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  if (artworkSource) {
    return (
      <View
        accessible
        accessibilityLabel={`${characterName}, stage ${stageNumber}, ${stageTitle}`}
        style={[
          styles.frame,
          compact ? styles.compact : styles.full,
          shouldAnimate && { borderColor: auraPalette.border },
        ]}
      >
        <Animated.View style={[styles.artworkMotionWrap, portraitAnimatedStyle]}>
          <Image
            source={artworkSource}
            blurRadius={blurRadius}
            resizeMode="cover"
            style={styles.artworkImage}
          />
        </Animated.View>
        {shouldAnimate ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraRingOverlay,
                { borderColor: auraPalette.border },
                auraFrameStyle,
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.evolutionFlash,
                { backgroundColor: auraPalette.glow },
                flashStyle,
              ]}
            />
          </>
        ) : null}
        {!hideStageOverlay ? (
          <View style={styles.stageBadge}>
            <Text numberOfLines={1} style={styles.stageBadgeText}>
              {compact ? `S${stageNumber}` : `${stageTitle} · STAGE ${stageNumber}`}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={`${characterName}, stage ${stageNumber}, art placeholder`}
      style={[styles.frame, compact ? styles.compact : styles.full]}
    >
      <Animated.View style={[styles.auraOuter, shouldAnimate && auraFrameStyle]} />
      <Animated.View style={[styles.auraInner, shouldAnimate && portraitAnimatedStyle]} />
      <View style={styles.sigil}>
        <Text style={styles.initial}>{initial || '?'}</Text>
      </View>
      {!hideStageOverlay ? (
        <View style={styles.placeholderCopy}>
          <Text style={styles.placeholderLabel}>ART PLACEHOLDER</Text>
          {resolution.isFallback ? (
            <Text style={styles.fallbackLabel}>MISSING OR UNKNOWN KEY</Text>
          ) : null}
          <Text numberOfLines={1} style={styles.stageLabel}>
            {stageTitle} · STAGE {stageNumber}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    aspectRatio: 4 / 5,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    backgroundColor: colors.bgPrimary,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { width: '100%' },
  compact: { width: 112 },
  artworkMotionWrap: {
    width: '100%',
    height: '100%',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  auraRingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.md,
    borderWidth: 2,
  },
  evolutionFlash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  stageBadge: {
    position: 'absolute',
    left: spacing.xs,
    right: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(6, 10, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    alignItems: 'center',
  },
  stageBadgeText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  auraOuter: {
    position: 'absolute',
    width: '76%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.crimsonBright,
    opacity: 0.35,
  },
  auraInner: {
    position: 'absolute',
    width: '58%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.amber,
    opacity: 0.5,
  },
  sigil: {
    width: '42%',
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderStrong,
    borderWidth: 1,
  },
  initial: { ...typography.h1, color: colors.textPrimary },
  placeholderCopy: {
    position: 'absolute',
    left: spacing.xs,
    right: spacing.xs,
    bottom: spacing.xs,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(10, 12, 18, 0.92)',
  },
  placeholderLabel: {
    ...typography.caption,
    color: colors.amber,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  fallbackLabel: {
    ...typography.caption,
    color: colors.crimsonBright,
    fontSize: 9,
    fontWeight: '700',
  },
  stageLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
    textAlign: 'center',
  },
});
