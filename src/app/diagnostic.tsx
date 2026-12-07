import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DIAGNOSTIC } from '@/content';
import { diagnosticPlan } from '@/convo/plan';
import { computeKpis, confidenceIndex, placeLevel, scoreGroups, Turn } from '@/kpi/compute';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { MicCheck } from '@/ui/MicCheck';
import { Bar, Btn, Card, ChatBubble, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';
import { VoicePanel } from '@/ui/VoicePanel';
import { useConversation } from '@/voice/useConversation';

export default function Diagnostic() {
  const t = useTheme();
  const router = useRouter();
  const { profile, addSession, set } = useApp();
  const scroller = useRef<any>(null);
  const plan = useMemo(() => diagnosticPlan(profile), [profile]);

  const [turns, setTurns] = useState<Turn[] | null>(null);
  const [ratings, setRatings] = useState<number[]>(Array(DIAGNOSTIC.selfRating.length).fill(0));
  const convo = useConversation({ plan, onDone: (all) => setTurns(all) });

  const total = plan.segments.length + 1;
  const partIndex = turns ? total - 1 : convo.segIdx;
  const label = turns ? 'HOW IT FEELS' : convo.segment.label;
  const progress = ((turns ? total - 1 : convo.segIdx) / total) * 100;

  const finish = () => {
    const felt = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    const all = turns ?? [];
    const session = addSession({ kind: 'diagnostic', title: 'Check-in', turns: all, felt });
    const cafeKpis = computeKpis(all.filter((x) => x.segment === 'cafe'));
    const ci = session.ci ?? confidenceIndex(scoreGroups(session.kpis, felt));
    // Without voice we cannot measure pace, so a typed check-in starts no higher than Level 2.
    const placed = placeLevel(ci, cafeKpis.latencyS);
    set({ placement: session.kpis.latencyS == null ? Math.min(2, placed) : placed });
    router.replace('/results');
  };

  const header = (
    <>
      <Eyebrow>
        CHECK-IN · PART {partIndex + 1} OF {total} · {label}
      </Eyebrow>
      <Bar value={progress} color={t.mint} height={8} />
    </>
  );

  if (turns) {
    const ready = ratings.every((r) => r > 0);
    return (
      <Screen gap={16} footer={<Btn label="See my results" disabled={!ready} onPress={finish} />}>
        {header}
        <H1 size={24}>Last part: how does speaking English feel?</H1>
        <T c={t.ink2}>1 is "not at all", 5 is "very much". There are no wrong answers.</T>
        {DIAGNOSTIC.selfRating.map((q, qi) => (
          <Card key={q} pad={14} radius={16} style={{ gap: 10 }}>
            <T size={14} w="medium">
              {q}
            </T>
            <Row gap={6}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} grow label={String(n)} on={ratings[qi] === n} onPress={() => setRatings((r) => r.map((x, i) => (i === qi ? n : x)))} />
              ))}
            </Row>
          </Card>
        ))}
      </Screen>
    );
  }

  return (
    <Screen
      scroll={false}
      gap={14}
      footer={convo.started && convo.turnCount >= 3 && !convo.finished ? <Btn label="Finish early and see results" kind="outline" height={48} onPress={convo.endNow} /> : undefined}>
      {header}
      {!convo.started ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          <H1 size={24}>A quick chat with your coach</H1>
          <T c={t.ink2} lh={1.5}>
            Your coach will ask a few questions, then play a barista and a classmate. Just answer the way you normally would. There are no wrong answers: this is how we find your starting level.
          </T>
          <MicCheck />
        </View>
      ) : (
        <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 6 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
          {convo.bubbles.slice(-6).map((b, i) => (
            <ChatBubble key={`${convo.bubbles.length}-${i}`} who={b.who} text={b.text} />
          ))}
        </ScrollView>
      )}
      <View style={{ flex: convo.started ? undefined : 1, justifyContent: 'center', paddingVertical: 8 }}>
        <VoicePanel convo={convo} size={convo.started ? 120 : 160} idleLabel="Tap your coach to begin" compact={convo.started} />
      </View>
    </Screen>
  );
}
