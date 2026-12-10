import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CHARACTER_CATALOG } from '@aurarank/core';
import { CharacterArtwork } from '@/src/features/characters/CharacterArtwork';
import { resolveCharacterStageAsset } from '@/src/features/characters/characterAssetRegistry';
import { spacing } from '@/src/theme/tokens';

export const animeBlue = {
  bgDeep: '#040814',
  bgMid: '#081229',
  cardBg: 'rgba(9, 19, 43, 0.94)',
  cardElevated: 'rgba(13, 27, 60, 0.96)',
  inputBg: '#071127',
  borderSubtle: '#1D3566',
  borderGlow: '#38BDF8',
  primary: '#2563EB',
  primaryBorder: '#60A5FA',
  cyan: '#38BDF8',
  cyanMuted: 'rgba(56, 189, 248, 0.14)',
  cobaltMuted: 'rgba(37, 99, 235, 0.22)',
  emerald: '#34D399',
  danger: '#FB7185',
  textPrimary: '#F8FAFC',
  textSecondary: '#BFDBFE',
  textMuted: '#7DD3FC',
} as const;

interface PosterTile {
  key: string;
  characterName: string;
  archetype: string;
  stageNumber: number;
  stageTitle: string;
  assetKey: string;
}

function buildPosterRows(): PosterTile[][] {
  const readyTiles: PosterTile[] = [];
  const secondaryTiles: PosterTile[] = [];

  for (const character of CHARACTER_CATALOG) {
    const stagesDescending = [...character.stages].reverse();
    let pickedPrimary = false;
    for (const stage of stagesDescending) {
      const resolved = resolveCharacterStageAsset(stage.assetKey);
      if (resolved.slot?.source) {
        const tile: PosterTile = {
          key: `${character.slug}-${stage.stageNumber}`,
          characterName: character.name,
          archetype: character.archetype,
          stageNumber: stage.stageNumber,
          stageTitle: stage.title,
          assetKey: stage.assetKey,
        };
        if (!pickedPrimary) {
          readyTiles.push(tile);
          pickedPrimary = true;
        } else {
          secondaryTiles.push(tile);
        }
      }
    }
  }

  const combined = [...readyTiles, ...secondaryTiles];
  const fallbackTiles = CHARACTER_CATALOG.slice(0, 9).map((character) => {
    const ascendant = character.stages[2];
    return {
      key: character.slug,
      characterName: character.name,
      archetype: character.archetype,
      stageNumber: ascendant.stageNumber,
      stageTitle: ascendant.title,
      assetKey: ascendant.assetKey,
    };
  });

  const tiles = (combined.length > 0 ? combined : fallbackTiles).slice(0, 9);
  while (tiles.length < 9 && fallbackTiles.length > 0) {
    tiles.push(fallbackTiles[tiles.length % fallbackTiles.length]!);
  }

  return [tiles.slice(0, 3), tiles.slice(3, 6), tiles.slice(6, 9)];
}

const POSTER_ROWS = buildPosterRows();

export function AuthPosterBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.root}>
      {/* Deep blue anime aura glows */}
      <View pointerEvents="none" style={styles.glowTopRight} />
      <View pointerEvents="none" style={styles.glowBottomLeft} />

      {/* Layered blurred AuraRank anime character poster wall */}
      <View pointerEvents="none" style={styles.posterWallContainer}>
        {POSTER_ROWS.map((row, rowIndex) => (
          <View
            key={`poster-row-${rowIndex}`}
            style={[
              styles.posterRow,
              rowIndex === 1 && styles.posterRowOffset,
              rowIndex === 2 && styles.posterRowTiltAlt,
            ]}
          >
            {row.map((tile) => (
              <View key={tile.key} style={styles.posterCard}>
                <View style={styles.posterArtworkWrap}>
                  <CharacterArtwork
                    characterName={tile.characterName}
                    stageNumber={tile.stageNumber}
                    stageTitle={tile.stageTitle}
                    assetKey={tile.assetKey}
                    blurRadius={10}
                    hideStageOverlay
                    animated={false}
                  />
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Dark blue readability scrim */}
      <View pointerEvents="none" style={styles.scrimTop} />
      <View pointerEvents="none" style={styles.scrimMain} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: animeBlue.bgDeep,
  },
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  glowTopRight: {
    position: 'absolute',
    top: -110,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 999,
    backgroundColor: 'rgba(37, 99, 235, 0.28)',
  },
  glowBottomLeft: {
    position: 'absolute',
    bottom: -90,
    left: -90,
    width: 280,
    height: 280,
    borderRadius: 999,
    backgroundColor: 'rgba(14, 165, 233, 0.2)',
  },
  posterWallContainer: {
    position: 'absolute',
    top: -28,
    left: -26,
    right: -26,
    bottom: 0,
    gap: 14,
    opacity: 0.56,
    transform: [{ rotate: '-6deg' }],
  },
  posterRow: {
    flexDirection: 'row',
    gap: 12,
  },
  posterRowOffset: {
    marginLeft: -36,
  },
  posterRowTiltAlt: {
    marginLeft: 18,
  },
  posterCard: {
    flex: 1,
    minWidth: 124,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2563EB',
    backgroundColor: '#091533',
    padding: 4,
    overflow: 'hidden',
  },
  posterArtworkWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(4, 8, 20, 0.56)',
  },
  scrimMain: {
    position: 'absolute',
    top: '18%',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(5, 11, 28, 0.72)',
  },
});
