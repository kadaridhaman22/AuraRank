import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';
import type { StoryCardModel, StoryCardTheme } from '@aurarank/core';
import { RankBadge } from '@/src/components/SystemBadge';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import { radii, spacing } from '@/src/theme/tokens';

const THEME_PALETTES: Record<
  StoryCardTheme,
  {
    bg: string;
    cardBorder: string;
    glowPrimary: string;
    glowSecondary: string;
    accent: string;
    accentSoft: string;
    badgeBorder: string;
  }
> = {
  cobalt: {
    bg: '#060D1E',
    cardBorder: '#0A84FF',
    glowPrimary: 'rgba(10, 132, 255, 0.28)',
    glowSecondary: 'rgba(90, 200, 250, 0.20)',
    accent: '#64D2FF',
    accentSoft: 'rgba(10, 132, 255, 0.16)',
    badgeBorder: 'rgba(100, 210, 255, 0.55)',
  },
  crimson: {
    bg: '#110710',
    cardBorder: '#FF375F',
    glowPrimary: 'rgba(255, 55, 95, 0.26)',
    glowSecondary: 'rgba(10, 132, 255, 0.18)',
    accent: '#FF6482',
    accentSoft: 'rgba(255, 55, 95, 0.16)',
    badgeBorder: 'rgba(255, 100, 130, 0.55)',
  },
  gold: {
    bg: '#100C05',
    cardBorder: '#FF9F0A',
    glowPrimary: 'rgba(255, 214, 10, 0.24)',
    glowSecondary: 'rgba(255, 159, 10, 0.20)',
    accent: '#FFD60A',
    accentSoft: 'rgba(255, 214, 10, 0.15)',
    badgeBorder: 'rgba(255, 214, 10, 0.55)',
  },
};

export const StoryCardPreview = React.forwardRef<ViewShotRef, { card: StoryCardModel }>(
  function StoryCardPreview({ card }, ref) {
    const palette = THEME_PALETTES[card.theme];

    return (
      <ViewShot
        ref={ref}
        options={{ format: 'png', quality: 1, result: 'tmpfile' }}
        style={[
          styles.posterFrame,
          { backgroundColor: palette.bg, borderColor: palette.cardBorder },
        ]}
      >
        {/* Background Aura Glows */}
        <View
          pointerEvents="none"
          style={[styles.glowTop, { backgroundColor: palette.glowPrimary }]}
        />
        <View
          pointerEvents="none"
          style={[styles.glowBottom, { backgroundColor: palette.glowSecondary }]}
        />

        {/* Header Strip */}
        <View style={styles.headerRow}>
          <View
            style={[
              styles.brandPill,
              { backgroundColor: palette.accentSoft, borderColor: palette.badgeBorder },
            ]}
          >
            <Text style={[styles.brandText, { color: palette.accent }]}>AURARANK</Text>
          </View>
          <RankBadge tier={card.rankTier} label={card.rankBadgeLabel} />
        </View>

        {/* Hero Portrait Centerpiece */}
        <View style={[styles.portraitWrap, { borderColor: palette.cardBorder }]}>
          <CharacterArtwork
            characterName={card.heroName}
            stageNumber={card.stageNumber}
            stageTitle={card.stageTitle}
            assetKey={card.assetKey}
            animated={false}
          />
        </View>

        {/* Identity + Match Headline */}
        <View style={styles.identityBlock}>
          <Text style={[styles.usernameLine, { color: palette.accent }]} numberOfLines={1}>
            @{card.username}
          </Text>
          <Text style={styles.headline} numberOfLines={2}>
            {card.headline}
          </Text>
          <Text style={styles.subheadline} numberOfLines={2}>
            {card.subheadline}
          </Text>
        </View>

        {/* Context Badges */}
        {card.badges.length > 0 ? (
          <View style={styles.badgeRow}>
            {card.badges.map((badge) => (
              <View
                key={badge}
                style={[
                  styles.chip,
                  { borderColor: palette.badgeBorder, backgroundColor: palette.accentSoft },
                ]}
              >
                <Text numberOfLines={1} style={[styles.chipText, { color: palette.accent }]}>
                  {badge}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* 2x2 Stats Grid */}
        <View style={styles.statsGrid}>
          {card.stats.map((stat) => (
            <View key={stat.label} style={styles.statBox}>
              <Text style={styles.statValue} numberOfLines={1}>
                {stat.value}
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Optional Lift PR Pills */}
        {card.liftRows.length > 0 ? (
          <View style={styles.liftList}>
            {card.liftRows.slice(0, 4).map((row) => (
              <View key={row.label} style={styles.liftPill}>
                <Text style={styles.liftName}>{row.label}</Text>
                <Text style={styles.liftVal}>{row.value}</Text>
                <Text style={[styles.liftTier, { color: palette.accent }]}>{row.rankTier}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Footer Strip */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>{card.footerTag}</Text>
          <Text style={[styles.footerStage, { color: palette.accent }]}>
            {card.heroName.split(',')[0]?.toUpperCase()} · STAGE {card.stageNumber}
          </Text>
        </View>
      </ViewShot>
    );
  },
);

const styles = StyleSheet.create({
  posterFrame: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 9 / 16,
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 1.5,
    padding: spacing.md,
    justifyContent: 'space-between',
    overflow: 'hidden',
    gap: 4,
  },
  glowTop: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 190,
    height: 190,
    borderRadius: 999,
  },
  glowBottom: {
    position: 'absolute',
    bottom: -70,
    left: -50,
    width: 210,
    height: 210,
    borderRadius: 999,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  brandText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  portraitWrap: {
    width: '46%',
    alignSelf: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  identityBlock: {
    alignItems: 'center',
    gap: 2,
  },
  usernameLine: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  headline: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subheadline: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(235, 235, 245, 0.72)',
    textAlign: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statBox: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: 'rgba(28, 28, 30, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: radii.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 8,
    fontWeight: '600',
    color: 'rgba(235, 235, 245, 0.6)',
    letterSpacing: 0.5,
  },
  liftList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
  },
  liftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(28, 28, 30, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  liftName: { fontSize: 8, fontWeight: '700', color: 'rgba(235, 235, 245, 0.65)' },
  liftVal: { fontSize: 9, fontWeight: '600', color: '#FFFFFF' },
  liftTier: { fontSize: 9, fontWeight: '800' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  footerText: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: 'rgba(235, 235, 245, 0.45)',
  },
  footerStage: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
