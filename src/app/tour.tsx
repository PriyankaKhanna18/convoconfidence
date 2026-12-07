import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { accent, Accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Btn, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';

const STEPS: { title: string; body: string; color: Accent }[] = [
  { title: 'Tap your coach and just talk', body: 'It is hands-free, like a phone call. Your coach listens, answers what you actually said, and you can tap to interrupt any time.', color: 'brand' },
  { title: 'Learn, quiz, practice, feedback', body: 'Every lesson teaches one unwritten rule, lets you practice it out loud with a character, then shows what went well and what to try.', color: 'sky' },
  { title: 'Then try it for real', body: 'Missions take your new phrase into a real café, class or call. That is where confidence really grows.', color: 'mint' },
  { title: 'Watch yourself improve', body: 'Track your response time, filler words and confidence. Level up and unlock new items for your avatar.', color: 'lemon' },
];

export default function Tour() {
  const t = useTheme();
  const router = useRouter();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const a = accent(t, step.color);
  const done = () => router.replace('/about');

  return (
    <Screen
      gap={24}
      footer={
        <>
          <Row gap={8} style={{ justifyContent: 'center', marginBottom: 6 }}>
            {STEPS.map((s, n) => (
              <View key={s.title} style={{ height: 8, width: n === i ? 28 : 8, borderRadius: 99, backgroundColor: n === i ? t.brand : t.lineStrong }} />
            ))}
          </Row>
          <Btn label={i === 3 ? 'Set up my profile' : 'Next'} onPress={() => (i < 3 ? setI(i + 1) : done())} />
        </>
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <Eyebrow>HOW IT WORKS · {i + 1} OF 4</Eyebrow>
        <Btn label="Skip" kind="ghost" height={44} onPress={done} style={{ paddingHorizontal: 10 }} />
      </Row>
      <View style={{ height: 300, borderRadius: 28, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 178, height: 178, borderRadius: 999, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 150, height: 150, borderRadius: 999, borderWidth: 4, borderColor: a.fill as string, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
            <T size={44} w="bold" c={a.text as string}>
              {i + 1}
            </T>
          </View>
        </View>
      </View>
      <H1>{step.title}</H1>
      <T size={16} c={t.ink2} lh={1.5}>
        {step.body}
      </T>
    </Screen>
  );
}
