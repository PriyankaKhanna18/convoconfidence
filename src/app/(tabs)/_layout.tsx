import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { font } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const ICONS: Record<string, (c: string) => React.ReactNode> = {
  index: (c) => (
    <>
      <Rect x="9" y="3" width="6" height="11" rx="3" stroke={c} strokeWidth={2} fill="none" />
      <Path d="M5.5 11.5 a6.5 6.5 0 0 0 13 0 M12 18 v3" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
    </>
  ),
  lessons: (c) => (
    <>
      <Path d="M4 5.5 C6.5 4 9.5 4 12 5.5 C14.5 4 17.5 4 20 5.5 V19 C17.5 17.5 14.5 17.5 12 19 C9.5 17.5 6.5 17.5 4 19 Z" stroke={c} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Path d="M12 5.5 V19" stroke={c} strokeWidth={2} />
    </>
  ),
  progress: (c) => (
    <>
      <Path d="M7 4 h10 v5 a5 5 0 0 1 -10 0 Z" stroke={c} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Path d="M7 6 H4 a3 3 0 0 0 3 4 M17 6 h3 a3 3 0 0 1 -3 4 M12 14 v4 M8 20 h8" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
    </>
  ),
  analytics: (c) => <Path d="M4 20 V4 M4 20 H20 M8 16 v-4 M12 16 V8 M16 16 v-6" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />,
  settings: (c) => (
    <>
      <Path d="M4 7 h9 M17 7 h3 M4 17 h3 M11 17 h9" stroke={c} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="15" cy="7" r="2.2" stroke={c} strokeWidth={2} fill="none" />
      <Circle cx="9" cy="17" r="2.2" stroke={c} strokeWidth={2} fill="none" />
    </>
  ),
};

const TITLES: Record<string, string> = { index: 'Coach', lessons: 'Lessons', progress: 'Progress', analytics: 'Analytics', settings: 'Settings' };

export default function TabsLayout() {
  const t = useTheme();
  const { onboarded, signedIn } = useApp();
  if (!onboarded || !signedIn) return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        title: TITLES[route.name],
        tabBarActiveTintColor: t.brandText,
        tabBarInactiveTintColor: t.ink3,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11 },
        tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.surface2, borderTopWidth: 1, height: 72, paddingTop: 8, paddingBottom: 10 },
        sceneStyle: { backgroundColor: t.bg },
        tabBarIcon: ({ color }) => (
          <Svg width={24} height={24} viewBox="0 0 24 24">
            {ICONS[route.name]?.(color as string)}
          </Svg>
        ),
      })}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="lessons" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="analytics" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
