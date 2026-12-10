import type { RankTier } from '@aurarank/core';

export const colors = {
  // Core surfaces (dark manhwa Hunter System)
  bgPrimary: '#07080D',
  bgSecondary: '#0D0F17',
  surfaceCard: '#131622',
  surfaceElevated: '#1A1F30',
  surfaceInput: '#0F121C',

  // Borders & highlights
  borderSubtle: '#23283B',
  borderStrong: '#343C57',
  highlightTop: 'rgba(255, 255, 255, 0.07)',
  surfaceGlass: 'rgba(19, 22, 34, 0.94)',

  // Accents
  crimson: '#E11D48',
  crimsonBright: '#FB3765',
  crimsonMuted: 'rgba(225, 29, 72, 0.16)',
  crimsonGlow: 'rgba(251, 55, 101, 0.28)',
  amber: '#F59E0B',
  amberMuted: 'rgba(245, 158, 11, 0.16)',
  amberGlow: 'rgba(245, 158, 11, 0.24)',
  cyan: '#38BDF8',
  cyanMuted: 'rgba(56, 189, 248, 0.14)',
  cyanGlow: 'rgba(56, 189, 248, 0.26)',
  emerald: '#10B981',
  emeraldMuted: 'rgba(16, 185, 129, 0.16)',

  // Text
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textOnAccent: '#FFFFFF',
} as const;

export const rankColors: Record<RankTier, { bg: string; border: string; text: string }> = {
  E: { bg: 'rgba(148, 163, 184, 0.14)', border: '#64748B', text: '#CBD5E1' },
  D: { bg: 'rgba(16, 185, 129, 0.14)', border: '#10B981', text: '#34D399' },
  C: { bg: 'rgba(56, 189, 248, 0.15)', border: '#38BDF8', text: '#7DD3FC' },
  B: { bg: 'rgba(168, 85, 247, 0.16)', border: '#A855F7', text: '#D8B4FE' },
  A: { bg: 'rgba(245, 158, 11, 0.16)', border: '#F59E0B', text: '#FCD34D' },
  S: { bg: 'rgba(225, 29, 72, 0.20)', border: '#FB3765', text: '#FDA4AF' },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const typography = {
  h1: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 21, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '700' as const, letterSpacing: 0.2 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  label: {
    fontSize: 12,
    fontWeight: '700' as const,
    letterSpacing: 1.1,
    textTransform: 'uppercase' as const,
  },
  caption: { fontSize: 12, fontWeight: '500' as const },
} as const;
