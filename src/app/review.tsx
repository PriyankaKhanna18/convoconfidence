import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { findLesson } from '@/content';
import { REVIEW_DAYS, XP } from '@/game/rules';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Bar, Btn, Card, Eyebrow, H1, Row, Screen, Spacer, T } from '@/ui/kit';
import { TopBar } from '@/ui/nav';

/** Spaced review: phrases come back after 1, 3, 7 and 14 days. Prompts fade to the first word. */
export default function Review() {
  const t = useTheme();
  const router = useRouter();
  const { phrases, reviewPhrase, finishReview } = useApp();
  const queue = useMemo(() => phrases.filter((p) => p.due <= Date.now()).slice(0, 8), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [finished, setFinished] = useState(false);

  if (queue.length === 0 || finished) {
    const next = phrases.filter((p) => p.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    return (
      <Screen footer={<Btn label="Back to lessons" onPress={() => router.back()} />}>
        <TopBar />
        <Eyebrow>PHRASE REVIEW</Eyebrow>
        <H1>{finished ? `Review done · +${XP.review} XP` : phrases.length ? 'Nothing due today' : 'No phrases yet'}</H1>
        <T c={t.ink2} lh={1.5}>
          {phrases.length === 0
            ? 'Finish a lesson and its phrases are saved here. They come back after 1, 3, 7 and 14 days so they stick.'
            : next
              ? `Your next phrase comes back on ${new Date(next.due).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}.`
              : 'You are all caught up.'}
        </T>
        {phrases.length ? (
          <View style={{ gap: 8 }}>
            <T size={14} c={t.ink2}>
              Saved phrases ({phrases.length})
            </T>
            {phrases.slice(-12).reverse().map((p) => (
              <Card key={p.text} radius={14} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
                <T size={14}>"{p.text}"</T>
                <T size={12} c={t.ink3} style={{ marginTop: 2 }}>
                  Comes back after {REVIEW_DAYS[p.step]} {REVIEW_DAYS[p.step] === 1 ? 'day' : 'days'}
                </T>
              </Card>
            ))}
          </View>
        ) : null}
      </Screen>
    );
  }

  const p = queue[i];
  const lesson = findLesson(p.lessonId)?.lesson;
  const firstWord = p.text.split(' ')[0];
  const answer = (remembered: boolean) => {
    reviewPhrase(p.text, remembered);
    setShown(false);
    if (i + 1 < queue.length) return setI(i + 1);
    finishReview();
    setFinished(true);
  };

  return (
    <Screen
      footer={
        shown ? (
          <Row>
            <Btn label="Not yet" kind="outline" onPress={() => answer(false)} style={{ flex: 1 }} />
            <Btn label="I said it" kind="mint" onPress={() => answer(true)} style={{ flex: 1 }} />
          </Row>
        ) : (
          <Btn label="Show the phrase" onPress={() => setShown(true)} />
        )
      }>
      <TopBar />
      <Eyebrow>
        PHRASE REVIEW · {i + 1} OF {queue.length}
      </Eyebrow>
      <Bar value={(i / queue.length) * 100} color={t.mint} height={8} />
      <T size={14} c={t.ink2}>
        From "{lesson?.title}"
      </T>
      <H1 size={24}>Say the phrase out loud.</H1>
      <Card pad={20} radius={20} border={shown ? t.mint : t.line} borderWidth={shown ? 2 : 1} style={{ minHeight: 120, justifyContent: 'center' }}>
        {shown ? (
          <T size={20} w="semibold" lh={1.35}>
            "{p.text}"
          </T>
        ) : (
          <T size={20} w="semibold" c={t.ink2} lh={1.35}>
            {p.step === 0 ? `"${firstWord} ..."` : 'No prompt this time. What was it?'}
          </T>
        )}
      </Card>
      <T size={13} c={t.ink3} lh={1.5}>
        {lesson?.roleplay.setting}
      </T>
      <Spacer />
    </Screen>
  );
}
