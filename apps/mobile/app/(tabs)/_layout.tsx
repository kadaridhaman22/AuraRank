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
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.35,
          marginTop: 2,
        },
        tabBarItemStyle: {
          borderRadius: 14,
          marginHorizontal: 4,
          marginVertical: 5,
        },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.bgSecondary,
          borderTopColor: colors.borderStrong,
          borderTopWidth: 1,
          minHeight: 64,
          paddingTop: 6,
          paddingBottom: 8,
          elevation: 14,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -5 },
          shadowOpacity: 0.22,
          shadowRadius: 16,
        },
        headerStyle: {
          backgroundColor: colors.bgSecondary,
          borderBottomColor: colors.borderSubtle,
          borderBottomWidth: 1,
        },
        headerTitleStyle: {
          fontSize: 17,
          fontWeight: '800',
          letterSpacing: 0.45,
        },
        headerTitleAlign: 'left',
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
              name={focused ? 'shield-half' : 'shield-half-outline'}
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
              name={focused ? 'barbell' : 'barbell-outline'}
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
              name={focused ? 'people' : 'people-outline'}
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
              name={focused ? 'flame' : 'flame-outline'}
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
              name={focused ? 'person-circle' : 'person-circle-outline'}
              size={size}
              color={focused ? colors.crimsonBright : colors.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
