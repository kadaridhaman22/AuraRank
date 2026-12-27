import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { colors } from '@/src/theme/tokens';

/**
 * Clean Apple-inspired OLED black canvas with a smooth fading atmospheric
 * top wash and crisp top specular hairline (no hard horizontal cutoff seam).
 */
export function AuraRankBackdrop({
  variant = 'app',
}: {
  variant?: 'auth' | 'app';
}) {
  const isAuth = variant === 'auth';

  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[
            styles.webGradient,
            {
              height: isAuth ? 380 : 280,
              backgroundImage: isAuth
                ? 'linear-gradient(180deg, rgba(10, 132, 255, 0.14) 0%, rgba(10, 132, 255, 0.05) 45%, rgba(0, 0, 0, 0) 100%)'
                : 'linear-gradient(180deg, rgba(10, 132, 255, 0.09) 0%, rgba(10, 132, 255, 0.03) 45%, rgba(0, 0, 0, 0) 100%)',
            },
          ]}
        />
        <View style={styles.topDivider} />
      </View>
    );
  }

  // Native smooth stepped fade (avoids extra native gradient deps while preventing hard seams)
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={[
          styles.nativeBand,
          { height: isAuth ? 110 : 80, backgroundColor: isAuth ? 'rgba(10, 132, 255, 0.08)' : 'rgba(10, 132, 255, 0.05)' },
        ]}
      />
      <View
        style={[
          styles.nativeBand,
          { height: isAuth ? 190 : 140, backgroundColor: isAuth ? 'rgba(10, 132, 255, 0.04)' : 'rgba(10, 132, 255, 0.025)' },
        ]}
      />
      <View
        style={[
          styles.nativeBand,
          { height: isAuth ? 280 : 210, backgroundColor: isAuth ? 'rgba(10, 132, 255, 0.015)' : 'rgba(10, 132, 255, 0.01)' },
        ]}
      />
      <View style={styles.topDivider} />
    </View>
  );
}

const styles = StyleSheet.create({
  webGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  nativeBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topDivider: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderSubtle,
  },
});
