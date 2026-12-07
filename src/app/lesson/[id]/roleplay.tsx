import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { findLesson, LessonRef } from '@/content';
import { useAiSource } from '@/ai/cohere';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, ChatBubble, Eyebrow, Pill, Row, Screen, T } from '@/ui/kit';
import { VoicePanel } from '@/ui/VoicePanel';
import { quieter } from '@/voice/speech';
import { useConversation } from '@/voice/useConversation';

function Play({ id, lessonRef }: { id: string; lessonRef: LessonRef }) {
  const t = useTheme();
  const router = useRouter();
  const { addSession, noise: maxNoise, profile } = useApp();
  const aiOn = !!useAiSource();
  const [hint, setHint] = useState(true);
  const scroller = useRef<any>(null);
  const { lesson, isBoss } = lessonRef;
  const rp = lesson.roleplay;
  const noise = quieter(rp.noise, maxNoise);

  const convo = useConversation({
    lines: rp.lines,
    askBack: rp.askBack,
    noise: rp.noise,
    ai: { character: rp.character, setting: rp.setting, level: lessonRef.level.n, learner: profile.name },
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
        <Row>
          <Btn label={hint ? 'Hide hint' : 'Show hint'} kind="outline" height={48} onPress={() => setHint(!hint)} style={{ flex: 1 }} />
          <Btn label="End role-play" kind="sky" height={48} onPress={convo.endNow} style={{ flex: 1 }} />
        </Row>
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Eyebrow c={isBoss ? t.lemonText : t.skyText}>ROLE-PLAY · {rp.label}</Eyebrow>
        </View>
        <Pill label={noise === 'off' ? 'Noise: off' : `Background noise: ${noise}`} c={t.lemonText} />
      </Row>
      <T size={14} c={t.ink2}>
        {rp.setting} Your coach plays: {rp.character}.{aiOn ? ' Live AI replies are on.' : ''}
      </T>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
        {convo.bubbles.map((b, i) => (
          <ChatBubble key={i} who={b.who} text={b.text} />
        ))}
        {hint ? (
          <View style={{ alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: t.mint, marginTop: 4 }}>
            <T size={13} c={t.mintText}>
              Hint: {rp.hint.toLowerCase()}
            </T>
          </View>
        ) : null}
      </ScrollView>
      <VoicePanel convo={convo} size={convo.started ? 116 : 150} idleLabel="Tap to start the scene" compact />
    </Screen>
  );
}

export default function Roleplay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ref = findLesson(id);
  if (!ref) return <Redirect href="/(tabs)/lessons" />;
  return <Play key={id} id={id} lessonRef={ref} />;
}
