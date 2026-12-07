import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';
import { speak } from '@/voice/speech';

const VOICES = ['Female voice', 'Male voice'] as const;
const MODES = [
  { label: 'Hands-free', sub: 'Talk naturally, tap to interrupt' },
  { label: 'Push-to-talk', sub: 'Hold to speak, for noisy places' },
] as const;

export default function Voice() {
  const t = useTheme();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { voice, mode, set } = useApp();
  const [playing, setPlaying] = useState('');
  const cancel = useRef(() => {});
  useEffect(() => () => cancel.current(), []);

  const play = (v: string) => {
    cancel.current();
    setPlaying(v);
    cancel.current = speak('Hey! Ready to practice? I am your coach.', v, () => setPlaying(''));
  };

  return (
    <Screen gap={20} footer={<Btn label={edit ? 'Save' : 'Continue'} onPress={() => (edit ? router.back() : router.push('/avatar'))} />}>
      <Eyebrow>{edit ? 'COACH' : 'STEP 2 OF 3 · YOUR COACH'}</Eyebrow>
      <H1>Pick your coach's voice</H1>
      <T c={t.ink2}>Both speak with a natural American accent. Tap play to hear a sample.</T>
      {VOICES.map((v) => {
        const color = v === 'Female voice' ? t.sky : t.brand;
        const on = voice === v;
        return (
          <Card key={v} pad={18} radius={20} border={on ? color : t.line} borderWidth={on ? 2 : 1} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Play ${v} sample`} onPress={() => play(v)} style={{ width: 48, height: 48, borderRadius: 999, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={18} height={18} viewBox="0 0 18 18">
                <Path d="M5 3 L15 9 L5 15 Z" fill={t.onFill} />
              </Svg>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set({ voice: v })} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
              <T size={17} w="semibold">
                {v}
              </T>
              <T size={13} c={t.ink2} style={{ marginTop: 4 }}>
                {playing === v ? 'Playing: "Hey! Ready to practice?"' : on ? 'Selected' : 'Tap to choose'}
              </T>
            </Pressable>
          </Card>
        );
      })}
      <View style={{ gap: 8, marginTop: 8 }}>
        <T size={14} c={t.ink2}>
          How do you want to talk?
        </T>
        <Row style={{ alignItems: 'stretch' }}>
          {MODES.map((m) => (
            <Chip key={m.label} grow label={m.label} sub={m.sub} on={mode === m.label} onPress={() => set({ mode: m.label })} />
          ))}
        </Row>
      </View>
    </Screen>
  );
}
