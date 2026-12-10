import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { accent, Accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useApp } from '@/store/useApp';
import { micLevel } from '@/voice/mic';
import { speakingLevel } from '@/voice/speech';
import type { OrbState } from '@/voice/useConversation';
import { lookFor } from './avatar/looks';
import { HandPose, Mood, Person } from './avatar/Person';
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

const REST_L: HandPose = { x: 30, y: 136, kind: 'fist' };
const REST_R: HandPose = { x: 90, y: 136, kind: 'fist' };

type Gesture = 'rest' | 'listen' | 'think' | 'wave' | 'thumbs' | 'explain' | 'offer' | 'point' | 'cheer';

const GESTURES: Record<Gesture, { left: HandPose; right: HandPose }> = {
  rest: { left: REST_L, right: REST_R },
  listen: { left: { x: 54, y: 110, kind: 'fist' }, right: { x: 64, y: 108, kind: 'fist' } },
  think: { left: REST_L, right: { x: 63, y: 70, kind: 'point', rot: -15 } },
  wave: { left: REST_L, right: { x: 92, y: 70, kind: 'open', rot: 10 } },
  thumbs: { left: REST_L, right: { x: 84, y: 92, kind: 'thumb' } },
  explain: { left: { x: 36, y: 100, kind: 'open', rot: -25 }, right: { x: 84, y: 100, kind: 'open', rot: 25 } },
  offer: { left: REST_L, right: { x: 86, y: 94, kind: 'open', rot: 40 } },
  point: { left: { x: 40, y: 108, kind: 'fist' }, right: { x: 84, y: 88, kind: 'point', rot: 8 } },
  cheer: { left: { x: 28, y: 74, kind: 'fist' }, right: { x: 92, y: 74, kind: 'fist' } },
};

const GREETING = /^\s*(hi|hey|hello|welcome|good (morning|afternoon|evening)|morning|thanks for (calling|joining))\b/i;
const PRAISE = /\b(great|nice|well done|good job|awesome|excellent|love that|perfect|amazing|nailed)\b/i;
const SPEAK_CYCLE: Gesture[] = ['explain', 'rest', 'offer', 'point', 'rest'];

function pickGesture(state: OrbState, speaking: boolean, line: string, sinceLine: number, now: number, cheer?: boolean): Gesture {
  if (cheer) return 'cheer';
  if (state === 'thinking') return 'think';
  if (state === 'listening') return 'listen';
  if (state === 'speaking' && speaking) {
    if (GREETING.test(line) && sinceLine < 1800) return 'wave';
    if (PRAISE.test(line) && sinceLine < 2600) return 'thumbs';
    return SPEAK_CYCLE[Math.floor((now + 900) / 2100) % SPEAK_CYCLE.length];
  }
  return 'rest';
}

const ease = (a: HandPose, b: HandPose, k: number): HandPose => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, kind: b.kind, rot: (a.rot ?? 0) + ((b.rot ?? 0) - (a.rot ?? 0)) * k });

/**
 * The coach, or the character it is playing, drawn as a person: their look
 * comes from the role (a barista wears a green apron, a professor glasses and a
 * blazer). They blink, nod while you talk, put a hand to the chin while
 * thinking, wave hello, give a thumbs-up for praise, gesture while explaining,
 * and move their mouth with their own voice. Tap or hold it like the old orb.
 */
export function CoachAvatar({
  state,
  speaking,
  size = 180,
  onPress,
  onPressIn,
  onPressOut,
  label = 'Talk to your coach',
  speaker = 'your coach',
  line = '',
  cheer,
}: {
  state: OrbState;
  /** True once the audio is actually playing. */
  speaking?: boolean;
  size?: number;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  label?: string;
  /** Who is shown, e.g. "a barista at a busy campus café". Defaults to the coach. */
  speaker?: string;
  /** What they are saying now, for greeting and praise gestures. */
  line?: string;
  cheer?: boolean;
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const voice = useApp((s) => s.voice);
  const look = lookFor(speaker, voice);
  const a = accent(t, STATE_ACCENT[state]);
  useFrames(!reduce);
  const now = Date.now();

  const blinkAt = useRef(now + 2500);
  if (now > blinkAt.current + 140) blinkAt.current = now + 2400 + Math.random() * 3200;
  const blinking = !reduce && now >= blinkAt.current && now <= blinkAt.current + 140;

  const lineAt = useRef({ line: '', at: now });
  if (line !== lineAt.current.line) lineAt.current = { line, at: now };

  const talk = state === 'speaking' && speaking ? speakingLevel() : 0;
  const hear = state === 'listening' ? micLevel() : 0;
  const gesture = pickGesture(state, !!speaking, line, now - lineAt.current.at, now, cheer);
  const target = GESTURES[gesture];

  // Hands glide to their pose instead of jumping.
  const hands = useRef({ left: REST_L, right: REST_R });
  const k = reduce ? 1 : 0.2;
  let right = ease(hands.current.right, target.right, k);
  let left = ease(hands.current.left, target.left, k);
  hands.current = { left, right };
  if (!reduce) {
    if (gesture === 'wave') right = { ...right, rot: (right.rot ?? 0) + Math.sin(now / 120) * 16 };
    if (state === 'speaking' && gesture !== 'wave') {
      const bob = Math.sin(now / 170) * talk * 2.4;
      right = { ...right, y: right.y + bob };
      left = { ...left, y: left.y - bob };
    }
  }

  const mood: Mood = cheer
    ? 'cheer'
    : state === 'thinking'
      ? 'thinking'
      : state === 'listening'
        ? 'attentive'
        : state === 'speaking' && PRAISE.test(line)
          ? 'happy'
          : state === 'idle'
            ? 'happy'
            : 'neutral';
  const nod = !reduce && state === 'listening' ? Math.sin(now / 260) * (0.6 + hear * 2.2) : 0;
  const head = {
    dx: 0,
    dy: nod,
    tilt: state === 'listening' ? -4 : state === 'thinking' ? 5 : reduce ? 0 : Math.sin(now / 1300) * 1.5 + talk * Math.sin(now / 300) * 1.5,
  };
  const gaze: [number, number] = state === 'thinking' ? [1.2, -1.4] : state === 'listening' ? [0, 0.3] : [0, 0];
  const brow = state === 'speaking' ? -talk * 1.6 : 0;
  const breathe = reduce ? 0 : Math.sin(now / 900) * 0.7;

  const ring = 1 + (state === 'listening' ? hear * 0.12 : state === 'speaking' ? talk * 0.06 : 0) + (reduce ? 0 : Math.sin(now / 700) * 0.012);
  const dots = Math.floor(now / 350) % 4;
  const outer = size * 1.18;

  return (
    <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: outer, height: outer, borderRadius: 999, backgroundColor: a.tint2, transform: [{ scale: ring }] }} />
      <View style={{ position: 'absolute', width: size * 1.08, height: size * 1.08, borderRadius: 999, backgroundColor: a.tint as string, transform: [{ scale: 1 + (ring - 1) * 0.6 }] }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={look.role === 'Coach' ? label : `${label}. Now playing: ${look.role}`}
        accessibilityHint={state === 'speaking' ? 'Interrupts the coach' : state === 'listening' ? 'Ends your turn' : undefined}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => ({ width: size, height: size, borderRadius: 999, overflow: 'hidden', backgroundColor: a.fill as string, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx="60" cy="60" r="60" fill="#FFFFFF" opacity={0.14} />
          <G transform="translate(60 70) scale(1.12) translate(-60 -70)">
            <Person look={look} mood={mood} talk={talk} blinking={blinking} gaze={gaze} brow={brow} head={head} breathe={breathe} hands={{ left, right }} />
          </G>
          {state === 'thinking' ? (
            <G>
              {[0, 1, 2].map((i) => (
                <Circle key={i} cx={86 + i * 8} cy={20} r={2.8} fill="#FFFFFF" opacity={i < dots ? 1 : 0.35} />
              ))}
            </G>
          ) : null}
        </Svg>
      </Pressable>
    </View>
  );
}
