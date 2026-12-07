import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { probeServerAi } from '@/ai/cohere';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  const t = useTheme();

  useEffect(() => {
    const off = useApp.persist.onFinishHydration(() => setHydrated(true));
    if (useApp.persist.hasHydrated()) setHydrated(true);
    return off;
  }, []);

  useEffect(() => {
    if (hydrated) useApp.getState().touchStreak();
  }, [hydrated]);

  // Live replies switch on by themselves when the server holds a Cohere key.
  useEffect(() => {
    probeServerAi();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = t.canvas;
      document.body.style.backgroundColor = t.canvas;
      document.documentElement.style.colorScheme = t.isDark ? 'dark' : 'light';
    }
  }, [t.canvas, t.isDark]);

  if (!fontsLoaded || !hydrated) return <View style={{ flex: 1, backgroundColor: t.bg }} />;

  // On a laptop the app sits in a phone-width column; on a phone it fills the screen.
  return (
    <SafeAreaProvider>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: t.canvas, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 430, backgroundColor: t.bg, overflow: 'hidden' }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'fade' }} />
        </View>
      </View>
    </SafeAreaProvider>
  );
}
