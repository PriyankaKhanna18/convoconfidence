import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { findLesson } from '@/content';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Eyebrow, Screen, T } from '@/ui/kit';
import { LessonHeader } from '@/ui/nav';

export default function Quiz() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ref = findLesson(id);
  const [n, setN] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  if (!ref) return <Redirect href="/(tabs)/lessons" />;
  const quiz = ref.lesson.quiz;
  const q = quiz[n];
  const right = pick === q.answer;
  const last = n === quiz.length - 1;
  const verdictColor = right ? t.mintText : t.lemonText;

  return (
    <Screen
      footer={
        <Btn
          label={last ? 'Start the role-play' : 'Next question'}
          disabled={pick == null}
          onPress={() => {
            if (last) return router.push(`/lesson/${id}/roleplay`);
            setN(n + 1);
            setPick(null);
          }}
        />
      }>
      <LessonHeader step={1} title={ref.lesson.title} />
      <Eyebrow>
        QUICK QUIZ · {n + 1} OF {quiz.length}
      </Eyebrow>
      <T size={24} w="bold" lh={1.25} accessibilityRole="header">
        {q.q}
      </T>
      {q.options.map((label, i) => {
        const chosen = pick === i;
        const isAnswer = i === q.answer;
        const style =
          pick != null && isAnswer
            ? { backgroundColor: t.mint, borderColor: t.mint, borderWidth: 1 }
            : chosen
              ? { backgroundColor: t.surface2, borderColor: t.lemonText, borderWidth: 2 }
              : { backgroundColor: t.surface, borderColor: t.lineStrong, borderWidth: 1 };
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            onPress={() => setPick(i)}
            style={[{ minHeight: 56, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, justifyContent: 'center' }, style]}>
            <T w={pick != null && (isAnswer || chosen) ? 'bold' : 'medium'} c={pick != null && isAnswer ? t.onFill : chosen ? t.lemonText : t.ink}>
              {label}
            </T>
          </Pressable>
        );
      })}
      {pick != null ? (
        <Card radius={16} border={verdictColor}>
          <T size={14} lh={1.5}>
            <T size={14} w="bold" c={verdictColor}>
              {right ? 'Exactly. ' : 'Not quite. '}
            </T>
            {q.why}
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}
