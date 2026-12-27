import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useAuth } from '@/src/hooks/useAuthSession';
import { colors } from '@/src/theme/tokens';

function AnimatedTabIcon({
  name,
  focused,
  size,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  focused: boolean;
  size: number;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(focused ? 1.06 : 1);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(focused ? 1.08 : 1, { damping: 18, stiffness: 300 });
  }, [focused, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Ionicons
        name={name}
        size={size}
        color={focused ? colors.systemBlueBright : colors.textMuted}
      />
    </Animated.View>
  );
}

export default function TabLayout() {
  const { profile } = useAuth();

  return (
      <Tabs
      key={profile?.id ?? 'no-profile'}
      screenOptions={{
        tabBarActiveTintColor: colors.systemBlueBright,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarStyle: {
          backgroundColor: colors.bgSecondary,
          borderTopColor: colors.borderSubtle,
          borderTopWidth: 1,
          minHeight: 60,
          paddingTop: 6,
          paddingBottom: 8,
        },
        headerStyle: {
          backgroundColor: colors.bgSecondary,
          borderBottomColor: colors.borderSubtle,
          borderBottomWidth: 1,
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 17,
          letterSpacing: -0.3,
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
            <AnimatedTabIcon
              name={focused ? 'home' : 'home-outline'}
              size={size}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workouts',
          tabBarIcon: ({ focused, size }) => (
            <AnimatedTabIcon
              name={focused ? 'barbell' : 'barbell-outline'}
              size={size}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="characters"
        options={{
          title: 'Companions',
          tabBarIcon: ({ focused, size }) => (
            <AnimatedTabIcon
              name={focused ? 'people' : 'people-outline'}
              size={size}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="quests"
        options={{
          title: 'Quests',
          tabBarIcon: ({ focused, size }) => (
            <AnimatedTabIcon
              name={focused ? 'flame' : 'flame-outline'}
              size={size}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, size }) => (
            <AnimatedTabIcon
              name={focused ? 'person-circle' : 'person-circle-outline'}
              size={size}
              focused={focused}
            />
          ),
        }}
      />
    </Tabs>
  );
}
