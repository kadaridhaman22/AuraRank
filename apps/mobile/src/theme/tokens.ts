import type { RankTier } from '@aurarank/core';

export const colors = {
  // Apple Dark Mode OLED & Grouped Surfaces
  bgPrimary: '#000000',
  bgSecondary: '#0C0C0E',
  surfaceCard: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  surfaceInput: '#141416',

  // Crisp iOS Hairlines & Glass Highlights
  borderSubtle: 'rgba(255, 255, 255, 0.09)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  highlightTop: 'rgba(255, 255, 255, 0.08)',
  surfaceGlass: 'rgba(28, 28, 30, 0.86)',

  // Apple System Blue & Cyan Accents
  systemBlue: '#0A84FF',
  systemBlueBright: '#409CFF',
  systemBlueMuted: 'rgba(10, 132, 255, 0.16)',
  cyan: '#5AC8FA',
  cyanBright: '#64D2FF',
  cyanMuted: 'rgba(90, 200, 250, 0.14)',
  cyanGlow: 'rgba(90, 200, 250, 0.24)',

  // Apple Semantic Accents
  crimson: '#FF375F',
  crimsonBright: '#FF453A',
  crimsonMuted: 'rgba(255, 55, 95, 0.15)',
  crimsonGlow: 'rgba(255, 55, 95, 0.22)',
  amber: '#FF9F0A',
  amberMuted: 'rgba(255, 159, 10, 0.16)',
  amberGlow: 'rgba(255, 159, 10, 0.24)',
  gold: '#FFD60A',
  emerald: '#30D158',
  emeraldMuted: 'rgba(48, 209, 88, 0.15)',

  // Apple HIG Dark Text Hierarchy
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(235, 235, 245, 0.68)',
  textMuted: 'rgba(235, 235, 245, 0.42)',
  textOnAccent: '#FFFFFF',
} as const;

export const rankColors: Record<RankTier, { bg: string; border: string; text: string }> = {
  E: { bg: 'rgba(142, 142, 147, 0.16)', border: 'rgba(142, 142, 147, 0.45)', text: '#D1D1D6' },
  D: { bg: 'rgba(48, 209, 88, 0.16)', border: 'rgba(48, 209, 88, 0.48)', text: '#30D158' },
  C: { bg: 'rgba(90, 200, 250, 0.16)', border: 'rgba(90, 200, 250, 0.50)', text: '#64D2FF' },
  B: { bg: 'rgba(191, 90, 242, 0.18)', border: 'rgba(191, 90, 242, 0.52)', text: '#DA8FFF' },
  A: { bg: 'rgba(255, 159, 10, 0.18)', border: 'rgba(255, 159, 10, 0.52)', text: '#FFB340' },
  S: { bg: 'rgba(255, 55, 95, 0.20)', border: 'rgba(255, 55, 95, 0.55)', text: '#FF6482' },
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
  sm: 10,
  md: 14,
  lg: 20,
  full: 999,
} as const;

export const typography = {
  h1: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.6 },
  h2: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.4 },
  h3: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22, letterSpacing: -0.1 },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
  },
  caption: { fontSize: 12, fontWeight: '500' as const, letterSpacing: 0 },
} as const;
