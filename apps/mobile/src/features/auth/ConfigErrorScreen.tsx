import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuraRankBackdrop } from '@/src/components/AuraRankBackdrop';
import { SystemCard, SystemWindowHeader } from '@/src/components/SystemCard';
import { SystemTag } from '@/src/components/SystemBadge';
import { colors, spacing, typography } from '@/src/theme/tokens';

export function ConfigErrorScreen({ message }: { message: string }) {
  return (
    <SafeAreaView style={styles.root}>
      <AuraRankBackdrop variant="app" />
      <View style={styles.center}>
        <SystemCard accent="crimson" style={styles.card}>
          <SystemWindowHeader
            title="SYSTEM CONFIGURATION"
            tone="crimson"
            rightSlot={<SystemTag label="OFFLINE" tone="crimson" />}
          />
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
  root: { flex: 1, backgroundColor: colors.bgPrimary, overflow: 'hidden' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 460 },
  title: { ...typography.h2, color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
