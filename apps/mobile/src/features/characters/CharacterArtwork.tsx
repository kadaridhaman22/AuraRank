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
  const crest = resolution.slot ? CREST_BY_CHARACTER[resolution.slot.characterSlug] ?? '✦' : initial || '✦';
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
        {shouldAnimate ? (
          <Animated.View style={[styles.artworkMotionWrap, portraitAnimatedStyle]}>
            <Image
              source={artworkSource}
              blurRadius={blurRadius}
              resizeMode="cover"
              style={styles.artworkImage}
            />
          </Animated.View>
        ) : (
          <View style={styles.artworkMotionWrap}>
            <Image
              source={artworkSource}
              blurRadius={blurRadius}
              resizeMode="cover"
              style={styles.artworkImage}
            />
          </View>
        )}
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
      accessibilityLabel={`${characterName}, stage ${stageNumber}, artwork pending`}
      style={[styles.frame, styles.pendingFrame, compact ? styles.compact : styles.full, { borderColor: auraPalette.border }]}
    >
      <Animated.View style={[styles.auraOuter, { borderColor: auraPalette.border }, shouldAnimate && auraFrameStyle]} />
      <Animated.View style={[styles.auraInner, { borderColor: auraPalette.border }, shouldAnimate && portraitAnimatedStyle]} />
      <View style={[styles.sigil, { borderColor: auraPalette.border }]}>
        <Text style={[styles.crest, { color: auraPalette.border }]}>{crest}</Text>
        <View style={[styles.crestDivider, { backgroundColor: auraPalette.border }]} />
        <Text style={styles.initial}>{initial || '?'}</Text>
      </View>
      <View style={styles.placeholderCopy}>
        <Text style={styles.placeholderLabel}>ARTWORK PENDING</Text>
        {resolution.isFallback ? <Text style={styles.fallbackLabel}>UNKNOWN CHARACTER</Text> : null}
        {!hideStageOverlay ? (
          <Text numberOfLines={1} style={styles.stageLabel}>
            {stageTitle} · STAGE {stageNumber}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const CREST_BY_CHARACTER: Record<string, string> = {
  'aria-sage': '✦',
  'nyra-dawnweaver': '☼',
  'mira-verdantscout': '❧',
  'elara-moonblade': '☾',
  'talia-frostoracle': '❄',
};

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
    borderColor: colors.cyan,
    opacity: 0.35,
  },
  auraInner: {
    position: 'absolute',
    width: '58%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.cyan,
    opacity: 0.5,
  },
  sigil: {
    width: '48%',
    aspectRatio: 1,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: 'rgba(9, 11, 16, 0.84)',
    borderColor: colors.cyan,
    borderWidth: 1,
  },
  crest: { fontSize: 23, fontWeight: '800' },
  crestDivider: { width: 22, height: 1, opacity: 0.8 },
  initial: { ...typography.h1, color: colors.textPrimary, fontSize: 20 },
  pendingFrame: {
    backgroundColor: '#090B10',
    shadowColor: colors.cyan,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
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
    letterSpacing: 0.5,
    fontSize: 9,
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
