import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuraRankBackdrop } from '@/src/components/AuraRankBackdrop';
import { colors, spacing } from '@/src/theme/tokens';

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  /** Enable on standalone stack screens that render without a navigation header. */
  safeTop?: boolean;
}

export function ScreenContainer({
  children,
  scroll = true,
  safeTop = false,
}: ScreenContainerProps) {
  return (
    <SafeAreaView
      style={styles.safe}
      edges={safeTop ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}
    >
      <AuraRankBackdrop variant="app" />
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    position: 'relative',
    flex: 1,
    backgroundColor: colors.bgPrimary,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
});
