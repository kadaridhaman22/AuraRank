import type { ImageSourcePropType } from 'react-native';

/**
 * Static stage-key registry for the local character art pipeline.
 * All 30 companion stage portraits (10 companions × 3 stages) live under
 * apps/mobile/assets/characters/ and use static require(...) calls for Expo Metro bundling.
 */
export interface CharacterStageAssetSlot {
  characterSlug: string;
  stageNumber: 1 | 2 | 3;
  status: 'ready' | 'placeholder';
  source: ImageSourcePropType | null;
}

export const CHARACTER_STAGE_ASSET_REGISTRY = {
  kairo_stage_1: {
    characterSlug: 'kairo-vanguard',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/kairo_stage_1.jpg'),
  },
  kairo_stage_2: {
    characterSlug: 'kairo-vanguard',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/kairo_stage_2.jpg'),
  },
  kairo_stage_3: {
    characterSlug: 'kairo-vanguard',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/kairo_stage_3.jpg'),
  },
  ren_stage_1: {
    characterSlug: 'ren-striker',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/ren_stage_1.jpg'),
  },
  ren_stage_2: {
    characterSlug: 'ren-striker',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/ren_stage_2.jpg'),
  },
  ren_stage_3: {
    characterSlug: 'ren-striker',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/ren_stage_3.jpg'),
  },
  torin_stage_1: {
    characterSlug: 'torin-sentinel',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/torin_stage_1.jpg'),
  },
  torin_stage_2: {
    characterSlug: 'torin-sentinel',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/torin_stage_2.jpg'),
  },
  torin_stage_3: {
    characterSlug: 'torin-sentinel',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/torin_stage_3.jpg'),
  },
  dax_stage_1: {
    characterSlug: 'dax-emberguard',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/dax_stage_1.jpg'),
  },
  dax_stage_2: {
    characterSlug: 'dax-emberguard',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/dax_stage_2.jpg'),
  },
  dax_stage_3: {
    characterSlug: 'dax-emberguard',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/dax_stage_3.jpg'),
  },
  soren_stage_1: {
    characterSlug: 'soren-voidrunner',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/soren_stage_1.jpg'),
  },
  soren_stage_2: {
    characterSlug: 'soren-voidrunner',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/soren_stage_2.jpg'),
  },
  soren_stage_3: {
    characterSlug: 'soren-voidrunner',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/soren_stage_3.jpg'),
  },
  aria_stage_1: {
    characterSlug: 'aria-sage',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/aria_stage_1.jpg'),
  },
  aria_stage_2: {
    characterSlug: 'aria-sage',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/aria_stage_2.jpg'),
  },
  aria_stage_3: {
    characterSlug: 'aria-sage',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/aria_stage_3.jpg'),
  },
  nyra_stage_1: {
    characterSlug: 'nyra-dawnweaver',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/nyra_stage_1.jpg'),
  },
  nyra_stage_2: {
    characterSlug: 'nyra-dawnweaver',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/nyra_stage_2.jpg'),
  },
  nyra_stage_3: {
    characterSlug: 'nyra-dawnweaver',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/nyra_stage_3.jpg'),
  },
  mira_stage_1: {
    characterSlug: 'mira-verdantscout',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/mira_stage_1.jpg'),
  },
  mira_stage_2: {
    characterSlug: 'mira-verdantscout',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/mira_stage_2.jpg'),
  },
  mira_stage_3: {
    characterSlug: 'mira-verdantscout',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/mira_stage_3.jpg'),
  },
  elara_stage_1: {
    characterSlug: 'elara-moonblade',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/elara_stage_1.jpg'),
  },
  elara_stage_2: {
    characterSlug: 'elara-moonblade',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/elara_stage_2.jpg'),
  },
  elara_stage_3: {
    characterSlug: 'elara-moonblade',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/elara_stage_3.jpg'),
  },
  talia_stage_1: {
    characterSlug: 'talia-frostoracle',
    stageNumber: 1,
    status: 'ready',
    source: require('../../../assets/characters/talia_stage_1.jpg'),
  },
  talia_stage_2: {
    characterSlug: 'talia-frostoracle',
    stageNumber: 2,
    status: 'ready',
    source: require('../../../assets/characters/talia_stage_2.jpg'),
  },
  talia_stage_3: {
    characterSlug: 'talia-frostoracle',
    stageNumber: 3,
    status: 'ready',
    source: require('../../../assets/characters/talia_stage_3.jpg'),
  },
} as const satisfies Record<string, CharacterStageAssetSlot>;

export function resolveCharacterStageAsset(assetKey?: string | null) {
  if (!assetKey) return { slot: null, isFallback: true } as const;
  const slot = Object.prototype.hasOwnProperty.call(CHARACTER_STAGE_ASSET_REGISTRY, assetKey)
    ? CHARACTER_STAGE_ASSET_REGISTRY[assetKey as keyof typeof CHARACTER_STAGE_ASSET_REGISTRY]
    : null;
  return { slot, isFallback: slot === null } as const;
}
