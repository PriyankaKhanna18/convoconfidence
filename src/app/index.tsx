import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, T } from '@/ui/kit';
import { useReduceMotion } from '@/ui/Orb';

export function Logo({ size = 132 }: { size?: number }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, pulse]);
  const outer = size + 52;
  return (
    <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: outer, height: outer, borderRadius: 999, backgroundColor: t.brandTint2, transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }} />
      <Animated.View style={{ position: 'absolute', width: size + 24, height: size + 24, borderRadius: 999, backgroundColor: t.brandTint, transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size * 0.48} height={size * 0.48} viewBox="0 0 64 64">
          <Path d="M10 16 h44 a6 6 0 0 1 6 6 v18 a6 6 0 0 1 -6 6 h-24 l-12 10 v-10 h-8 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 6 -6z" fill="none" stroke="#1B1A19" strokeWidth={4} />
          <Path d="M22 31 h4 M30 26 v10 M38 23 v16 M46 29 v4" stroke="#1B1A19" strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </View>
    </View>
  );
}

export default function Splash() {
  const t = useTheme();
  const router = useRouter();
  const { onboarded, signedIn, consent } = useApp();

  const next = () => router.replace(!signedIn ? '/login' : !consent ? '/consent' : '/about');

  useEffect(() => {
    if (onboarded && signedIn) return;
    const id = setTimeout(next, 3000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded, signedIn]);

  if (onboarded && signedIn) return <Redirect href="/(tabs)" />;

  return (
    <Pressable accessibilityLabel="Skip intro" onPress={next} style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', gap: 28, padding: 32 }}>
      <Logo />
      <View style={{ alignItems: 'center', gap: 10 }}>
        <T size={32} w="bold" center>
          ConvoConfidence <T size={32} w="bold" c={t.brandText}>AI</T>
        </T>
        <T size={17} c={t.ink2} center>
          Speak up. Sound like you.
        </T>
      </View>
      <Btn label="Get started" onPress={next} style={{ marginTop: 24, paddingHorizontal: 32 }} height={52} />
    </Pressable>
  );
}
