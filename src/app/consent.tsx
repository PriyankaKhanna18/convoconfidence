import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, H1, Screen, T } from '@/ui/kit';

export default function Consent() {
  const t = useTheme();
  const router = useRouter();
  const set = useApp((s) => s.set);
  const [agree, setAgree] = useState(false);

  const points: [string, string, string][] = [
    ['We measure, not judge.', 'Your voice is used during practice to measure pauses, filler words and response time. Your accent is never scored. Optional accent practice only checks which words a listener would catch.', t.brandText],
    ['How the coach hears you.', 'Your microphone measures when you start and stop talking. The words you say are sent to our AI provider so the coach can reply. When full speech analysis is on, a short recording of each reply is sent too, to count pauses and "um"s. Recordings are not kept after they are analysed.', t.mintText],
    ['Where your progress lives.', 'With an account, your progress is saved to it so you can use any device. As a guest, it stays on this device only.', t.lemonText],
    ['You are in control.', 'Download or delete everything any time in Settings.', t.skyText],
  ];

  return (
    <Screen
      top={40}
      footer={
        <Btn
          label="Agree and continue"
          disabled={!agree}
          onPress={() => {
            set({ consent: true });
            router.replace('/tour');
          }}
        />
      }>
      <H1>Your voice, your data</H1>
      <T c={t.ink2} lh={1.5}>
        Before you speak, here is what happens to your recordings.
      </T>
      <View style={{ gap: 12 }}>
        {points.map(([head, body, color]) => (
          <Card key={head} radius={16}>
            <T size={14} lh={1.5}>
              <T size={14} w="bold" c={color}>
                {head}{' '}
              </T>
              {body}
            </T>
          </Card>
        ))}
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agree }}
        onPress={() => setAgree(!agree)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: agree ? t.brand : t.ink3, backgroundColor: agree ? t.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {agree ? (
            <Svg width={14} height={14} viewBox="0 0 14 14">
              <Path d="M2 7.5 L5.5 11 L12 3.5" stroke="#1B1A19" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          ) : null}
        </View>
        <T>I am 18 or older and I agree</T>
      </Pressable>
    </Screen>
  );
}
