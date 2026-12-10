import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { findLesson, LessonRef } from '@/content';
import { lessonPlan } from '@/convo/plan';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { MicCheck } from '@/ui/MicCheck';
import { Btn, ChatBubble, Eyebrow, Pill, Row, Screen, T } from '@/ui/kit';
import { LessonHeader } from '@/ui/nav';
import { VoicePanel } from '@/ui/VoicePanel';
import { quieter } from '@/voice/speech';
import { useConversation } from '@/voice/useConversation';

function Play({ id, lessonRef, again }: { id: string; lessonRef: LessonRef; again?: string }) {
  const t = useTheme();
  const router = useRouter();
  const { addSession, noise: maxNoise, profile, sessions } = useApp();
  const [hint, setHint] = useState(true);
  const scroller = useRef<any>(null);
  const { lesson, isBoss } = lessonRef;
  const rp = lesson.roleplay;
  const noise = quieter(rp.noise, maxNoise);
  const prev = again ? sessions.find((s) => s.id === again) : undefined;
  const plan = useMemo(
    () => lessonPlan(lessonRef, profile, again ? { focus: prev?.notes?.next } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lessonRef, profile, again],
  );
  const firstVoiceSession = !sessions.some((s) => s.turns.some((x) => !x.typed));

  const convo = useConversation({
    plan,
    onDone: (turns) => {
      if (turns.length === 0) return router.back();
      const session = addSession({ kind: isBoss ? 'boss' : 'lesson', title: lesson.title, lessonId: id, turns, felt: null });
      router.replace(`/lesson/${id}/debrief?s=${session.id}`);
    },
  });

  return (
    <Screen
      scroll={false}
      gap={12}
      top={24}
      footer={
        convo.started ? (
          <Row>
            <Btn label={hint ? 'Hide hint' : 'Show hint'} kind="outline" height={48} onPress={() => setHint(!hint)} style={{ flex: 1 }} />
            <Btn label="End and get feedback" kind="sky" height={48} disabled={convo.turnCount === 0 || convo.finished} onPress={convo.endNow} style={{ flex: 1 }} />
          </Row>
        ) : undefined
      }>
      <LessonHeader step={2} title={lesson.title} />
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Eyebrow c={isBoss ? t.lemonText : t.skyText}>ROLE-PLAY · {rp.label}</Eyebrow>
        </View>
        <Pill label={noise === 'off' ? 'Quiet room' : `Background noise: ${noise}`} c={t.lemonText} />
      </Row>
      <T size={14} c={t.ink2}>
        {rp.setting} Your coach plays the {rp.character.toLowerCase()} and will react to whatever you say.
      </T>
      {again && prev?.notes?.next ? (
        <View style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: t.surface2 }}>
          <T size={13} c={t.ink2} lh={1.4}>
            <T size={13} w="bold" c={t.lemonText}>
              Round {(sessions.filter((s) => s.lessonId === id).length) + 1}. This time, try:{' '}
            </T>
            {prev.notes.next.replace(/^next time,?\s*/i, '').replace(/^./, (c) => c.toUpperCase())}
          </T>
        </View>
      ) : null}
      {!convo.started && firstVoiceSession ? <MicCheck /> : null}
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
        {convo.bubbles.map((b, i) => (
          <ChatBubble key={i} who={b.who} text={b.text} />
        ))}
        {hint && convo.started ? (
          <View style={{ alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: t.mint, marginTop: 4 }}>
            <T size={13} c={t.mintText}>
              Hint: {rp.hint.toLowerCase()}
            </T>
          </View>
        ) : null}
      </ScrollView>
      <VoicePanel convo={convo} size={convo.started ? 112 : 150} idleLabel="Tap to start the scene" compact />
    </Screen>
  );
}

export default function Roleplay() {
  const { id, again } = useLocalSearchParams<{ id: string; again?: string }>();
  const ref = findLesson(id);
  if (!ref) return <Redirect href="/(tabs)/lessons" />;
  return <Play key={`${id}:${again ?? ''}`} id={id} lessonRef={ref} again={again} />;
}
