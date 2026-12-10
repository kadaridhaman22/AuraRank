import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
    bg: '#050A19',
    cardBorder: '#2563EB',
    glowPrimary: 'rgba(37, 99, 235, 0.30)',
    glowSecondary: 'rgba(56, 189, 248, 0.22)',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    badgeBorder: '#38BDF8',
  },
  crimson: {
    bg: '#0C0714',
    cardBorder: '#E11D48',
    glowPrimary: 'rgba(225, 29, 72, 0.28)',
    glowSecondary: 'rgba(59, 130, 246, 0.20)',
    accent: '#FB7185',
    accentSoft: 'rgba(251, 113, 133, 0.14)',
    badgeBorder: '#FB7185',
  },
  gold: {
    bg: '#080B18',
    cardBorder: '#F59E0B',
    glowPrimary: 'rgba(245, 158, 11, 0.26)',
    glowSecondary: 'rgba(37, 99, 235, 0.22)',
    accent: '#FBBF24',
    accentSoft: 'rgba(251, 191, 36, 0.14)',
    badgeBorder: '#FBBF24',
  },
};

export const StoryCardPreview = React.forwardRef<
  React.ComponentRef<typeof View>,
  { card: StoryCardModel }
>(
  function StoryCardPreview({ card }, ref) {
    const palette = THEME_PALETTES[card.theme];

    return (
      <View
        ref={ref}
        collapsable={false}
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
                style={[styles.chip, { borderColor: palette.badgeBorder, backgroundColor: palette.accentSoft }]}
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
                <Text style={[styles.liftTier, { color: palette.accent }]}>
                  {row.rankTier}
                </Text>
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
      </View>
    );
  },
);

const styles = StyleSheet.create({
  posterFrame: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 9 / 16,
    alignSelf: 'center',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    padding: spacing.md,
    justifyContent: 'space-between',
    overflow: 'hidden',
    gap: spacing.xs,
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
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  brandText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  portraitWrap: {
    width: '54%',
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
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headline: {
    fontSize: 17,
    fontWeight: '900',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  subheadline: {
    fontSize: 11,
    fontWeight: '600',
    color: '#CBD5E1',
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
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statBox: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: 'rgba(10, 17, 36, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    borderRadius: radii.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  statLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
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
    backgroundColor: 'rgba(7, 13, 28, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  liftName: { fontSize: 8, fontWeight: '800', color: '#94A3B8' },
  liftVal: { fontSize: 9, fontWeight: '700', color: '#E2E8F0' },
  liftTier: { fontSize: 9, fontWeight: '900' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  footerText: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#64748B',
  },
  footerStage: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
});
