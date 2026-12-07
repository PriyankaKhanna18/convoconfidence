import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { findLesson, lessonTag } from '@/content';
import { XP } from '@/game/rules';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Eyebrow, Row, Screen, T } from '@/ui/kit';

export default function LessonIntro() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ref = findLesson(id);
  if (!ref) return <Redirect href="/(tabs)/lessons" />;
  const { lesson, isBoss } = ref;
  const stepColors = [t.brand, t.mint, t.sky];

  return (
    <Screen
      top={16}
      footer={
        <>
          <T size={13} c={t.ink3} center>
            Quick quiz, role-play, debrief, then your mission · +{isBoss ? XP.boss : XP.lesson} XP
          </T>
          <Btn label={isBoss ? 'Start boss battle' : 'Start lesson'} kind={isBoss ? 'lemon' : 'brand'} onPress={() => router.push(`/lesson/${id}/quiz`)} />
        </>
      }>
      <Btn label="Back" kind="ghost" height={44} onPress={() => router.back()} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      <Eyebrow c={isBoss ? t.lemonText : t.skyText}>{lessonTag(ref)}</Eyebrow>
      <T size={30} w="bold" accessibilityRole="header">
        {lesson.title}
      </T>
      <Card pad={18} radius={20}>
        <T size={12} w="bold" c={t.brandText}>
          {isBoss ? 'THE CHALLENGE' : 'THE UNWRITTEN RULE'}
        </T>
        <T style={{ marginTop: 8 }} lh={1.5}>
          {lesson.rule}
        </T>
      </Card>
      {lesson.steps ? (
        <Row wrap>
          {lesson.steps.map((s, i) => (
            <React.Fragment key={s}>
              {i > 0 ? (
                <T size={14} w="bold" c={t.ink3}>
                  then
                </T>
              ) : null}
              <View style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: stepColors[i % 3] }}>
                <T size={14} w="bold" c={t.onFill}>
                  {s}
                </T>
              </View>
            </React.Fragment>
          ))}
        </Row>
      ) : null}
      <T size={14} c={t.ink2}>
        Phrases you'll practice
      </T>
      <View style={{ gap: 8 }}>
        {lesson.phrases.map((p) => (
          <Card key={p} radius={14} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
            <T>"{p}"</T>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
