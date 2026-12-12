import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform } from 'react-native';
import { colors } from '@/src/theme/tokens';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.crimson,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: { backgroundColor: colors.surfaceCard, borderTopColor: colors.borderSubtle, elevation: 0, shadowOpacity: 0, height: Platform.OS === 'ios' ? 84 : 64, paddingTop: 7 },
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarHideOnKeyboard: true,
      animation: 'fade',
      sceneStyle: { backgroundColor: colors.bgPrimary },
      headerStyle: { backgroundColor: colors.bgSecondary },
      headerTintColor: colors.textPrimary,
      headerShadowVisible: false,
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={focused ? colors.crimsonBright : colors.textMuted} /> }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout', tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? 'barbell' : 'barbell-outline'} size={size} color={focused ? colors.crimsonBright : colors.textMuted} /> }} />
      <Tabs.Screen name="characters" options={{ title: 'Characters', tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? 'people' : 'people-outline'} size={size} color={focused ? colors.crimsonBright : colors.textMuted} /> }} />
      <Tabs.Screen name="quests" options={{ title: 'Quests', tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? 'flame' : 'flame-outline'} size={size} color={focused ? colors.crimsonBright : colors.textMuted} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={size} color={focused ? colors.crimsonBright : colors.textMuted} /> }} />
    </Tabs>
  );
}
