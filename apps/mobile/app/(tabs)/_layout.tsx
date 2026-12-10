import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors } from '@/src/theme/tokens';

export default function TabLayout() {
  const { profile } = useAuth();

  return (
    <Tabs
      key={profile?.id ?? 'no-profile'}
      screenOptions={{
        tabBarActiveTintColor: colors.crimsonBright,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.bgSecondary,
          borderTopColor: colors.borderSubtle,
        },
        headerStyle: {
          backgroundColor: colors.bgSecondary,
        },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="shield-half-outline"
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workout',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="barbell-outline"
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="characters"
        options={{
          title: 'Characters',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="people-outline"
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="quests"
        options={{
          title: 'Quests',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="flame-outline"
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="person-circle-outline"
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
