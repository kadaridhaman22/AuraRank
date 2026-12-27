import type { StarterCharacterSlug } from '../schemas/common';

export type EvolutionVideoStyle = 'goku-saiyan';

export interface EvolutionVideoSpec {
  style: EvolutionVideoStyle;
  styleBadge: string;
  headline: string;
  subline: string;
  durationMs: number;
  chargeEndMs: number;
  burstEndMs: number;
  auraPrimary: string;
  auraSecondary: string;
  lightningColor: string;
  flashColor: string;
  powerMultiplierLabel: string;
}

const GOKU_SAIYAN_SPEC: EvolutionVideoSpec = {
  style: 'goku-saiyan',
  styleBadge: 'GOKU · SUPER SAIYAN STYLE',
  headline: 'LIMITS SHATTERED',
  subline: 'Golden Ki Ascension Complete',
  durationMs: 6000,
  chargeEndMs: 1900,
  burstEndMs: 3100,
  auraPrimary: '#FFD60A',
  auraSecondary: '#FF9F0A',
  lightningColor: '#64D2FF',
  flashColor: '#FFFBEB',
  powerMultiplierLabel: '×50 POWER SURGE',
};

/**
 * Resolves the anime evolution video/cinematic specification for a companion.
 * Currently uses the Goku Super Saiyan style across evolutions while keeping a
 * clean per-character registry so unique character videos can be plugged in later.
 */
export function getEvolutionVideoSpec(
  _characterSlug: StarterCharacterSlug | string,
  targetStage: number,
): EvolutionVideoSpec {
  if (targetStage >= 3) {
    return {
      ...GOKU_SAIYAN_SPEC,
      headline: 'ASCENDED BEYOND LIMITS',
      subline: 'Ultimate Super Saiyan Aura Unlocked',
      powerMultiplierLabel: '×100 APEX SURGE',
    };
  }
  return GOKU_SAIYAN_SPEC;
}
