import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { accent, Accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import type { OrbState } from '@/voice/useConversation';

// The orb tells you what is happening: coral when ready, mint while listening,
// grape while thinking, sky while the coach speaks.
export const ORB_ACCENT: Record<OrbState, Accent> = { idle: 'brand', listening: 'mint', thinking: 'grape', speaking: 'sky' };

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

export function Orb({
  state,
  size = 168,
  onPress,
  onPressIn,
  onPressOut,
  label = 'Talk to your coach',
}: {
  state: OrbState;
  size?: number;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  label?: string;
}) {
  const t = useTheme();
  const a = accent(t, ORB_ACCENT[state]);
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const active = state === 'listening' || state === 'speaking' || state === 'thinking';

  useEffect(() => {
    if (!active || reduce) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const half = state === 'thinking' ? 450 : 800;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduce, state, pulse]);

  const r1 = size * 0.085;
  const r2 = size * 0.18;
  const outer = size + r2 * 2;
  const scale1 = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const scale2 = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] });
  const icon = size * 0.32;

  return (
    <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: outer, height: outer, borderRadius: 999, backgroundColor: a.tint2, transform: [{ scale: scale2 }] }} />
      <Animated.View style={{ position: 'absolute', width: size + r1 * 2, height: size + r1 * 2, borderRadius: 999, backgroundColor: a.tint as string, transform: [{ scale: scale1 }] }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => ({ width: size, height: size, borderRadius: 999, backgroundColor: a.fill as string, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Svg width={icon} height={icon} viewBox="0 0 56 56">
          <Rect x="19" y="8" width="18" height="28" rx="9" fill="none" stroke="#1B1A19" strokeWidth={4} />
          <Path d="M12 28 a16 16 0 0 0 32 0 M28 44 v6" stroke="#1B1A19" strokeWidth={4} fill="none" strokeLinecap="round" />
        </Svg>
      </Pressable>
    </View>
  );
}
