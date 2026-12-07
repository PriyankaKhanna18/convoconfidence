import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { accent, Accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { micLevel } from '@/voice/mic';
import { speakingLevel } from '@/voice/speech';
import type { OrbState } from '@/voice/useConversation';
import { useReduceMotion } from './Orb';

export const STATE_ACCENT: Record<OrbState, Accent> = { idle: 'brand', listening: 'mint', thinking: 'grape', speaking: 'sky' };

/** Re-renders about 30 times a second while `on`. */
function useFrames(on: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on || typeof requestAnimationFrame === 'undefined') return;
    let id = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last > 33) {
        last = ts;
        setN((n) => (n + 1) % 1e6);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [on]);
}

/**
 * The coach, animated: blinks, looks up while thinking, leans in and reacts to
 * your voice while listening, and moves its mouth with the loudness of its own
 * voice while speaking. Tap or hold it like the old orb.
 */
export function CoachAvatar({
  state,
  speaking,
  size = 180,
  onPress,
  onPressIn,
  onPressOut,
  label = 'Talk to your coach',
  look = 'coach',
}: {
  state: OrbState;
  /** True once the coach's audio is actually playing. */
  speaking?: boolean;
  size?: number;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  label?: string;
  look?: 'coach' | 'partner';
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const a = accent(t, STATE_ACCENT[state]);
  useFrames(!reduce);
  const blinkAt = useRef(Date.now() + 2500);
  const now = Date.now();
  if (now > blinkAt.current + 140) blinkAt.current = now + 2400 + Math.random() * 3200;
  const blinking = !reduce && now >= blinkAt.current && now <= blinkAt.current + 140;

  const talk = state === 'speaking' && speaking ? speakingLevel() : 0;
  const hear = state === 'listening' ? micLevel() : 0;
  const breathe = reduce ? 0 : Math.sin(now / 900) * 0.8;
  const tilt = state === 'listening' ? -5 : state === 'thinking' ? 4 : 0;
  const eyeDx = state === 'thinking' ? 3 : 0;
  const eyeDy = state === 'thinking' ? -3 : 0;
  const ring = 1 + (state === 'listening' ? hear * 0.12 : state === 'speaking' ? talk * 0.06 : 0) + (reduce ? 0 : Math.sin(now / 700) * 0.012);
  const dots = Math.floor(now / 350) % 4;

  const skin = look === 'coach' ? '#E0A47E' : '#B97F5A';
  const hair = look === 'coach' ? '#2A2038' : '#3A2A1E';
  const shirt = look === 'coach' ? t.brand : t.sky;
  const outer = size * 1.18;

  return (
    <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: outer, height: outer, borderRadius: 999, backgroundColor: a.tint2, transform: [{ scale: ring }] }} />
      <View style={{ position: 'absolute', width: size * 1.08, height: size * 1.08, borderRadius: 999, backgroundColor: a.tint as string, transform: [{ scale: 1 + (ring - 1) * 0.6 }] }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={state === 'speaking' ? 'Interrupts the coach' : state === 'listening' ? 'Ends your turn' : undefined}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => ({ width: size, height: size, borderRadius: 999, overflow: 'hidden', backgroundColor: a.fill as string, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <G transform={`translate(0 ${breathe}) rotate(${tilt} 60 70)`}>
            {/* shoulders */}
            <Path d="M22 124 C22 96 40 86 60 86 C80 86 98 96 98 124 Z" fill={shirt} />
            <Path d="M50 86 L60 96 L70 86" fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeLinejoin="round" />
            <Path d="M54 74 h12 v14 h-12 Z" fill={skin} />
            {/* head */}
            <Ellipse cx="60" cy="54" rx="23" ry="25" fill={skin} />
            {look === 'coach' ? (
              <>
                <Circle cx="60" cy="25" r="9" fill={hair} />
                <Path d="M36 56 C34 32 50 26 60 28 C72 26 88 34 84 56 C80 46 74 40 60 40 C48 40 40 46 36 56 Z" fill={hair} />
                <Circle cx="44" cy="62" r="2" fill="#F5C33B" />
              </>
            ) : (
              <Path d="M37 50 C37 30 83 30 83 50 C77 40 43 40 37 50 Z" fill={hair} />
            )}
            {/* brows */}
            <Path d={`M45 ${state === 'listening' ? 43 : 45} q6 -3 11 0`} stroke={hair} strokeWidth={2.4} fill="none" strokeLinecap="round" />
            <Path d={`M64 ${state === 'listening' ? 43 : 45} q6 -3 11 0`} stroke={hair} strokeWidth={2.4} fill="none" strokeLinecap="round" />
            {/* eyes */}
            {blinking ? (
              <>
                <Path d="M47 53 h7 M66 53 h7" stroke="#14142A" strokeWidth={2.2} strokeLinecap="round" />
              </>
            ) : (
              <>
                <Ellipse cx={50.5 + eyeDx} cy={53 + eyeDy} rx={3} ry={3.4} fill="#14142A" />
                <Ellipse cx={69.5 + eyeDx} cy={53 + eyeDy} rx={3} ry={3.4} fill="#14142A" />
                <Circle cx={51.5 + eyeDx} cy={52 + eyeDy} r={0.9} fill="#FFFFFF" />
                <Circle cx={70.5 + eyeDx} cy={52 + eyeDy} r={0.9} fill="#FFFFFF" />
              </>
            )}
            {/* cheeks */}
            <Circle cx="45" cy="63" r="3.5" fill="#F08A7A" opacity={0.35} />
            <Circle cx="75" cy="63" r="3.5" fill="#F08A7A" opacity={0.35} />
            {/* mouth */}
            {talk > 0.04 ? (
              <G>
                <Ellipse cx="60" cy="67" rx={5.5 + talk * 1.5} ry={1.4 + talk * 5.5} fill="#5A1E1E" />
                <Ellipse cx="60" cy={67 + talk * 3} rx={3.2} ry={talk * 1.8} fill="#E86A6A" />
              </G>
            ) : state === 'thinking' ? (
              <Path d="M55 68 q5 -1.5 10 0" stroke="#5A1E1E" strokeWidth={2.2} fill="none" strokeLinecap="round" />
            ) : (
              <Path d="M52 65 Q60 72 68 65" stroke="#5A1E1E" strokeWidth={2.4} fill="none" strokeLinecap="round" />
            )}
          </G>
          {state === 'thinking' ? (
            <G>
              {[0, 1, 2].map((i) => (
                <Circle key={i} cx={88 + i * 8} cy={22} r={2.8} fill="#FFFFFF" opacity={i < dots ? 1 : 0.35} />
              ))}
            </G>
          ) : null}
        </Svg>
      </Pressable>
    </View>
  );
}
