import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SystemCard } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { colors, spacing, typography } from '@/src/theme/tokens';

export function ConfigErrorScreen({ message }: { message: string }) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <SystemCard accent="crimson">
          <SystemTag label="SYSTEM CONFIGURATION" tone="crimson" />
          <Text style={styles.title}>Backend Environment Missing</Text>
          <Text style={styles.body}>{message}</Text>
          <Text style={styles.hint}>
            Copy apps/mobile/.env.example to apps/mobile/.env and restart Expo. Never add
            service-role keys to mobile environment variables.
          </Text>
        </SystemCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgPrimary },
  center: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  title: { ...typography.h2, color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
