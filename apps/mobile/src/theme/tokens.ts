import type { RankTier } from '@aurarank/core';
/** AuraRank: warm mineral neutrals, restrained sage, clear hierarchy. */
export const colors = {
  bgPrimary: '#F5F4F0', bgSecondary: '#ECEBE5', surfaceCard: '#FFFFFF',
  surfaceElevated: '#F8F8F4', surfaceInput: '#F0F0EA',
  borderSubtle: '#E2E2DA', borderStrong: '#C9CBC0',
  crimson: '#718A73', crimsonBright: '#879D86', crimsonMuted: 'rgba(113,138,115,0.14)',
  amber: '#B18C5A', amberMuted: 'rgba(177,140,90,0.14)',
  cyan: '#78949A', cyanMuted: 'rgba(120,148,154,0.14)',
  emerald: '#718A73', emeraldMuted: 'rgba(113,138,115,0.14)',
  textPrimary: '#242722', textSecondary: '#73776F', textMuted: '#999D94', textOnAccent: '#FFFFFF',
} as const;
export const rankColors: Record<RankTier,{bg:string;border:string;text:string}> = {
 E:{bg:'#F0F0EC',border:'#C9CBC0',text:'#73776F'},D:{bg:'#E8EEE7',border:'#A8BBA6',text:'#526D55'},
 C:{bg:'#E9EFF0',border:'#A9BEC1',text:'#58767B'},B:{bg:'#EEECE7',border:'#C5B9A6',text:'#86745D'},
 A:{bg:'#F2EDE3',border:'#D5C19F',text:'#92764A'},S:{bg:'#E8EEE7',border:'#879D86',text:'#49634C'},
};
export const spacing={xs:4,sm:8,md:12,lg:16,xl:24,xxl:32} as const;
export const radii={sm:8,md:12,lg:16,full:999} as const;
export const typography={
 h1:{fontSize:28,fontWeight:'800' as const,letterSpacing:-0.7},
 h2:{fontSize:21,fontWeight:'700' as const,letterSpacing:-0.4},
 h3:{fontSize:16,fontWeight:'700' as const,letterSpacing:-0.1},
 body:{fontSize:15,fontWeight:'400' as const,lineHeight:22},
 label:{fontSize:11,fontWeight:'700' as const,letterSpacing:1.2,textTransform:'uppercase' as const},
 caption:{fontSize:12,fontWeight:'500' as const},
} as const;
