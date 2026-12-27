import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { getEvolutionVideoSpec, type StarterCharacterSlug } from '@aurarank/core';
import { SystemTag } from '@/src/components/SystemBadge';
import { SystemButton } from '@/src/components/SystemButton';
import { resolveCharacterStageAsset } from '@/src/features/characters/characterAssetRegistry';
import { colors, radii, spacing, typography } from '@/src/theme/tokens';

export interface AnimeEvolutionVideoPayload {
  characterSlug: StarterCharacterSlug | string;
  characterName: string;
  fromStageNumber: number;
  fromStageTitle: string;
  fromAssetKey: string;
  toStageNumber: number;
  toStageTitle: string;
  toAssetKey: string;
  isPreview?: boolean;
}

const SPEED_LINE_POSITIONS = [8, 17, 26, 38, 52, 66, 77, 88, 94];
const EMBER_OFFSETS = [-110, -76, -42, -12, 18, 48, 82, 112];

function KiEmber({ offsetX, delay, active }: { offsetX: number; delay: number; active: boolean }) {
  const reducedMotion = useReducedMotion();
  const rise = useSharedValue(0);

  useEffect(() => {
    if (!active || reducedMotion) {
      cancelAnimation(rise);
      rise.value = 0;
      return;
    }
    rise.value = 0;
    rise.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(rise);
  }, [active, delay, reducedMotion, rise]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: rise.value < 0.2 ? rise.value * 4 : Math.max(0, (1 - rise.value) * 1.1),
    transform: [
      { translateX: offsetX },
      { translateY: -rise.value * 260 },
      { scale: 1 - rise.value * 0.5 },
    ],
  }));

  return <Animated.View pointerEvents="none" style={[styles.ember, animStyle]} />;
}

/**
 * Full-screen Goku-style Super Saiyan anime evolution video player.
 * Plays immediately after a character evolves (and can be previewed/replayed anytime).
 */
export function AnimeEvolutionModal({
  payload,
  onClose,
}: {
  payload: AnimeEvolutionVideoPayload | null;
  onClose: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'charge' | 'burst' | 'revealed'>('charge');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playNonce, setPlayNonce] = useState(0);
  const payloadKey = payload
    ? `${payload.characterSlug}:${payload.fromStageNumber}->${payload.toStageNumber}`
    : null;
  const [trackedKey, setTrackedKey] = useState<string | null>(payloadKey);
  if (trackedKey !== payloadKey) {
    setTrackedKey(payloadKey);
    setPhase('charge');
    setElapsedMs(0);
  }

  const shakeX = useSharedValue(0);
  const auraScale = useSharedValue(0.8);
  const auraOpacity = useSharedValue(0.25);
  const shockwaveScale = useSharedValue(0.3);
  const shockwaveOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const pillarHeightScale = useSharedValue(0.2);
  const revealScale = useSharedValue(0.86);
  const lightningOpacity = useSharedValue(0);
  const timelineProgress = useSharedValue(0);

  const spec = payload
    ? getEvolutionVideoSpec(payload.characterSlug, payload.toStageNumber)
    : null;

  const startPlayback = useCallback(() => {
    setPhase('charge');
    setElapsedMs(0);
    setPlayNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!payload || !spec) return;

    if (reducedMotion) {
      timelineProgress.value = 1;
      revealScale.value = 1;
      auraScale.value = 1.08;
      auraOpacity.value = 0.72;
      flashOpacity.value = 0;
      return;
    }

    // Reset shared values
    shakeX.value = 0;
    auraScale.value = 0.78;
    auraOpacity.value = 0.3;
    shockwaveScale.value = 0.35;
    shockwaveOpacity.value = 0;
    flashOpacity.value = 0;
    pillarHeightScale.value = 0.25;
    revealScale.value = 0.88;
    lightningOpacity.value = 0;
    timelineProgress.value = 0;

    // Video progress timeline
    timelineProgress.value = withTiming(1, {
      duration: spec.durationMs,
      easing: Easing.linear,
    });

    // Phase 1: Camera tremble + charging Ki aura + crackling lightning
    shakeX.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 48 }),
        withTiming(5, { duration: 48 }),
        withTiming(-3, { duration: 48 }),
        withTiming(3, { duration: 48 }),
      ),
      10,
      false,
    );

    auraScale.value = withSequence(
      withTiming(1.16, { duration: spec.chargeEndMs, easing: Easing.inOut(Easing.quad) }),
      withTiming(1.42, { duration: 600, easing: Easing.out(Easing.cubic) }),
      withRepeat(
        withSequence(
          withTiming(1.14, { duration: 950, easing: Easing.inOut(Easing.sin) }),
          withTiming(1.04, { duration: 950, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );

    auraOpacity.value = withSequence(
      withTiming(0.85, { duration: spec.chargeEndMs }),
      withTiming(0.95, { duration: 500 }),
      withRepeat(
        withSequence(
          withTiming(0.82, { duration: 950 }),
          withTiming(0.55, { duration: 950 }),
        ),
        -1,
        false,
      ),
    );

    lightningOpacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 75 }),
        withTiming(0.1, { duration: 110 }),
        withTiming(0.85, { duration: 60 }),
        withTiming(0, { duration: 180 }),
      ),
      8,
      false,
    );

    pillarHeightScale.value = withDelay(
      500,
      withSequence(
        withTiming(1.2, { duration: spec.chargeEndMs - 300, easing: Easing.out(Easing.cubic) }),
        withTiming(0.92, { duration: 800 }),
      ),
    );

    // Phase 2: Golden Super Saiyan Shockwave + Flash
    shockwaveScale.value = withDelay(
      spec.chargeEndMs - 100,
      withTiming(2.8, { duration: 950, easing: Easing.out(Easing.cubic) }),
    );
    shockwaveOpacity.value = withDelay(
      spec.chargeEndMs - 100,
      withSequence(
        withTiming(0.95, { duration: 120 }),
        withTiming(0, { duration: 830, easing: Easing.out(Easing.quad) }),
      ),
    );

    flashOpacity.value = withDelay(
      spec.chargeEndMs,
      withSequence(
        withTiming(0.96, { duration: 240, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 900, easing: Easing.out(Easing.cubic) }),
      ),
    );

    // Phase 3: Ascended Reveal slam
    revealScale.value = withDelay(
      spec.chargeEndMs + 220,
      withSpring(1, { damping: 12, stiffness: 210 }),
    );

    const burstTimer = setTimeout(() => {
      setPhase('burst');
    }, spec.chargeEndMs);

    const revealTimer = setTimeout(() => {
      setPhase('revealed');
    }, spec.chargeEndMs + 320);

    const tickInterval = setInterval(() => {
      setElapsedMs((prev) => Math.min(prev + 100, spec.durationMs));
    }, 100);

    return () => {
      clearTimeout(burstTimer);
      clearTimeout(revealTimer);
      clearInterval(tickInterval);
      cancelAnimation(shakeX);
      cancelAnimation(auraScale);
      cancelAnimation(auraOpacity);
      cancelAnimation(shockwaveScale);
      cancelAnimation(shockwaveOpacity);
      cancelAnimation(flashOpacity);
      cancelAnimation(pillarHeightScale);
      cancelAnimation(revealScale);
      cancelAnimation(lightningOpacity);
      cancelAnimation(timelineProgress);
    };
  }, [
    auraOpacity,
    auraScale,
    flashOpacity,
    lightningOpacity,
    payload,
    pillarHeightScale,
    playNonce,
    reducedMotion,
    revealScale,
    shakeX,
    shockwaveOpacity,
    shockwaveScale,
    spec,
    timelineProgress,
  ]);

  const portraitStageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: phase === 'charge' ? shakeX.value : 0 },
      { scale: phase === 'revealed' ? revealScale.value : 1 },
    ],
  }));

  const auraGlowStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
    transform: [{ scale: auraScale.value }],
  }));

  const shockwaveStyle = useAnimatedStyle(() => ({
    opacity: shockwaveOpacity.value,
    transform: [{ scale: shockwaveScale.value }],
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const pillarStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: pillarHeightScale.value }],
  }));

  const lightningStyle = useAnimatedStyle(() => ({
    opacity: lightningOpacity.value,
  }));

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${Math.round(timelineProgress.value * 1000) / 10}%` as `${number}%`,
  }));

  if (!payload || !spec) return null;

  const effectivePhase = reducedMotion ? 'revealed' : phase;
  const effectiveElapsedMs = reducedMotion ? spec.durationMs : elapsedMs;
  const progressRatio = Math.min(Math.max(effectiveElapsedMs / Math.max(spec.durationMs, 1), 0), 1);
  const effectivePowerDisplay = reducedMotion
    ? 9001
    : Math.round(
        1400 + Math.pow(progressRatio, 1.5) * (payload.toStageNumber >= 3 ? 18500 : 9001),
      );

  const activeAssetKey = effectivePhase === 'charge' ? payload.fromAssetKey : payload.toAssetKey;
  const activeStageNum = effectivePhase === 'charge' ? payload.fromStageNumber : payload.toStageNumber;
  const activeStageTitle = effectivePhase === 'charge' ? payload.fromStageTitle : payload.toStageTitle;
  const resolution = resolveCharacterStageAsset(activeAssetKey);
  const currentSec = (effectiveElapsedMs / 1000).toFixed(1);
  const totalSec = (spec.durationMs / 1000).toFixed(1);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={styles.root}>
        {/* Dramatic Ki Speed Lines */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {SPEED_LINE_POSITIONS.map((leftPct, idx) => (
            <View
              key={leftPct}
              style={[
                styles.speedLine,
                {
                  left: `${leftPct}%`,
                  backgroundColor:
                    idx % 2 === 0 ? 'rgba(255, 214, 10, 0.16)' : 'rgba(90, 200, 250, 0.14)',
                },
              ]}
            />
          ))}
        </View>

        {/* Top Apple-clean Video Header */}
        <View style={styles.topBar}>
          <SystemTag
            label={payload.isPreview ? `${spec.styleBadge} · PREVIEW` : spec.styleBadge}
            tone="amber"
          />
          <Pressable onPress={onClose} style={styles.skipPill}>
            <Text style={styles.skipText}>{effectivePhase === 'revealed' ? 'Close' : 'Skip'}</Text>
            <Ionicons name="close" size={16} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* Main Goku Super Saiyan Transformation Stage */}
        <View style={styles.stageCenter}>
          {/* Rising Golden Ki Pillar */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.kiPillarOuter,
              {
                backgroundColor:
                  effectivePhase === 'charge'
                    ? 'rgba(90, 200, 250, 0.18)'
                    : 'rgba(255, 214, 10, 0.24)',
              },
              pillarStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.kiPillarInner,
              {
                backgroundColor:
                  effectivePhase === 'charge'
                    ? 'rgba(100, 210, 255, 0.22)'
                    : 'rgba(255, 159, 10, 0.28)',
              },
              pillarStyle,
            ]}
          />

          {/* Pulsing Golden Super Saiyan Aura Halo */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.auraHalo,
              {
                borderColor: effectivePhase === 'charge' ? spec.lightningColor : spec.auraPrimary,
                backgroundColor:
                  effectivePhase === 'charge'
                    ? 'rgba(90, 200, 250, 0.16)'
                    : 'rgba(255, 214, 10, 0.22)',
              },
              auraGlowStyle,
            ]}
          />

          {/* Expanding Shockwave Ring */}
          <Animated.View
            pointerEvents="none"
            style={[styles.shockwaveRing, { borderColor: spec.auraPrimary }, shockwaveStyle]}
          />

          {/* Crackling Super Saiyan Lightning Bolts */}
          <Animated.View pointerEvents="none" style={[styles.lightningLayer, lightningStyle]}>
            <Ionicons name="flash" size={38} color={spec.lightningColor} style={styles.boltTL} />
            <Ionicons name="flash" size={44} color={spec.auraPrimary} style={styles.boltTR} />
            <Ionicons name="flash" size={36} color={spec.auraPrimary} style={styles.boltBL} />
            <Ionicons name="flash" size={40} color={spec.lightningColor} style={styles.boltBR} />
          </Animated.View>

          {/* Rising Golden Ki Embers */}
          {EMBER_OFFSETS.map((offset, idx) => (
            <KiEmber
              key={offset}
              offsetX={offset}
              delay={idx * 170}
              active={effectivePhase !== 'charge'}
            />
          ))}

          {/* Character Transformation Frame */}
          <Animated.View
            style={[
              styles.portraitCard,
              {
                borderColor: effectivePhase === 'charge' ? spec.lightningColor : spec.auraPrimary,
              },
              portraitStageStyle,
            ]}
          >
            {resolution.slot?.source ? (
              <Image
                source={resolution.slot.source}
                resizeMode="cover"
                style={styles.portraitImage}
              />
            ) : (
              <View style={styles.fallbackAvatar}>
                <Text style={styles.fallbackInitial}>
                  {payload.characterName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.stageOverlay}>
              <Text style={styles.stageOverlayText}>
                STAGE {activeStageNum} · {activeStageTitle.toUpperCase()}
              </Text>
            </View>
          </Animated.View>

          {/* Power Level Surge Readout */}
          <View style={styles.powerCard}>
            <Text style={styles.powerLabel}>
              {effectivePhase === 'charge'
                ? 'CHARGING KI AURA'
                : effectivePhase === 'burst'
                  ? 'SUPER SAIYAN TRANSFORMATION'
                  : spec.powerMultiplierLabel}
            </Text>
            <Text style={styles.powerValue}>
              {effectivePowerDisplay.toLocaleString('en-IN')} PL
            </Text>
          </View>
        </View>

        {/* Bottom Apple Frosted Info & Video Controls */}
        <View style={styles.bottomCard}>
          <Text style={styles.eyebrow}>
            {effectivePhase === 'revealed' ? spec.headline : 'EVOLUTION SEQUENCE'}
          </Text>
          <Text style={styles.charTitle}>{payload.characterName}</Text>
          <Text style={styles.subline}>
            {effectivePhase === 'revealed'
              ? `Congratulations! Ascended to Stage ${payload.toStageNumber}: ${payload.toStageTitle}`
              : `${payload.fromStageTitle} → ${payload.toStageTitle} · ${spec.subline}`}
          </Text>

          {/* Video Timeline Bar */}
          <View style={styles.timelineWrap}>
            <View style={styles.timelineTrack}>
              <Animated.View style={[styles.timelineFill, progressBarStyle]} />
            </View>
            <View style={styles.timelineMeta}>
              <Text style={styles.timeText}>{currentSec}s</Text>
              <Text style={styles.timeText}>{totalSec}s</Text>
            </View>
          </View>

          <View style={styles.controlsRow}>
            <View style={styles.controlCol}>
              <SystemButton
                label="Replay Video"
                variant="secondary"
                onPress={startPlayback}
              />
            </View>
            <View style={styles.controlCol}>
              <SystemButton
                label={effectivePhase === 'revealed' ? 'Done' : 'Continue'}
                onPress={onClose}
              />
            </View>
          </View>
        </View>

        {/* Blinding Golden-White Transformation Flash */}
        <Animated.View
          pointerEvents="none"
          style={[styles.flashOverlay, { backgroundColor: spec.flashColor }, flashStyle]}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#040407',
    justifyContent: 'space-between',
    padding: spacing.lg,
    overflow: 'hidden',
  },
  speedLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 4,
  },
  skipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  skipText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  stageCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  kiPillarOuter: {
    position: 'absolute',
    width: 220,
    height: '88%',
    borderRadius: 999,
  },
  kiPillarInner: {
    position: 'absolute',
    width: 140,
    height: '88%',
    borderRadius: 999,
  },
  auraHalo: {
    position: 'absolute',
    width: 270,
    height: 320,
    borderRadius: 36,
    borderWidth: 2,
  },
  shockwaveRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 999,
    borderWidth: 3,
  },
  lightningLayer: {
    position: 'absolute',
    width: 290,
    height: 340,
  },
  boltTL: { position: 'absolute', top: 8, left: 6, transform: [{ rotate: '-20deg' }] },
  boltTR: { position: 'absolute', top: 14, right: 8, transform: [{ rotate: '22deg' }] },
  boltBL: { position: 'absolute', bottom: 18, left: 10, transform: [{ rotate: '15deg' }] },
  boltBR: { position: 'absolute', bottom: 10, right: 10, transform: [{ rotate: '-18deg' }] },
  ember: {
    position: 'absolute',
    bottom: '32%',
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.gold,
  },
  portraitCard: {
    width: 215,
    aspectRatio: 4 / 5,
    borderRadius: 24,
    borderWidth: 2.5,
    backgroundColor: '#0A0A0D',
    overflow: 'hidden',
  },
  portraitImage: {
    width: '100%',
    height: '100%',
  },
  fallbackAvatar: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackInitial: {
    fontSize: 56,
    fontWeight: '800',
    color: colors.gold,
  },
  stageOverlay: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: 'rgba(10, 10, 14, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 214, 10, 0.35)',
    alignItems: 'center',
  },
  stageOverlayText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
    letterSpacing: 0.4,
  },
  powerCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(28, 28, 30, 0.85)',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 214, 10, 0.32)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs + 3,
  },
  powerLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.amber,
    letterSpacing: 0.8,
  },
  powerValue: {
    ...typography.h3,
    color: colors.gold,
    fontVariant: ['tabular-nums'],
  },
  bottomCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.lg,
    gap: spacing.sm,
    zIndex: 4,
  },
  eyebrow: {
    ...typography.label,
    color: colors.gold,
  },
  charTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  subline: {
    ...typography.body,
    color: colors.textSecondary,
  },
  timelineWrap: {
    gap: 4,
    marginTop: 2,
  },
  timelineTrack: {
    height: 5,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  timelineFill: {
    height: '100%',
    borderRadius: radii.full,
    backgroundColor: colors.gold,
  },
  timelineMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  controlCol: {
    flex: 1,
  },
  flashOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
});
