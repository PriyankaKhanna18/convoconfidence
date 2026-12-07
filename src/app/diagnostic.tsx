import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DIAGNOSTIC } from '@/content';
import { computeKpis, confidenceIndex, placeLevel, scoreGroups, Turn } from '@/kpi/compute';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Bar, Btn, Card, ChatBubble, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';
import { VoicePanel } from '@/ui/VoicePanel';
import { useConversation } from '@/voice/useConversation';

export default function Diagnostic() {
  const t = useTheme();
  const router = useRouter();
  const { profile, addSession, set } = useApp();
  const scroller = useRef<any>(null);

  // The speaking parts run as one conversation; each line remembers which part it belongs to.
  const script = useMemo(() => {
    const parts = DIAGNOSTIC.parts.filter((p) => !p.proOnly || profile.role === 'Working professional');
    const lines: string[] = [];
    const askBack: boolean[] = [];
    const partOf: number[] = [];
    parts.forEach((p, pi) =>
      p.lines.forEach((line, li) => {
        lines.push(((li === 0 && p.cue ? p.cue + ' ' : '') + line).replace('{name}', profile.name || 'there'));
        askBack.push(p.askBack[li]);
        partOf.push(pi);
      }),
    );
    return { parts, lines, askBack, partOf };
  }, [profile.role, profile.name]);

  const [turns, setTurns] = useState<Turn[] | null>(null);
  const [ratings, setRatings] = useState<number[]>(Array(DIAGNOSTIC.selfRating.length).fill(0));
  const convo = useConversation({ lines: script.lines, askBack: script.askBack, noise: 'low', onDone: setTurns });

  const total = script.parts.length + 1;
  const partIndex = turns ? total - 1 : script.partOf[Math.min(convo.turnCount, script.lines.length - 1)];
  const label = turns ? 'HOW IT FEELS' : script.parts[partIndex].label;
  const progress = ((turns ? script.lines.length : convo.turnCount) / (script.lines.length + 1)) * 100;

  const finish = () => {
    const felt = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    const all = turns ?? [];
    const session = addSession({ kind: 'diagnostic', title: 'Check-in', turns: all, felt });
    const cafe = script.parts.findIndex((p) => p.key === 'cafe');
    const cafeKpis = computeKpis(all.filter((_, i) => script.partOf[i] === cafe));
    const ci = session.ci ?? confidenceIndex(scoreGroups(session.kpis, felt));
    set({ placement: placeLevel(ci, cafeKpis.latencyS) });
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
      footer={convo.started && convo.turnCount >= 2 ? <Btn label="Finish early and see results" kind="outline" height={48} onPress={convo.endNow} /> : undefined}>
      {header}
      {!convo.started ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          <H1 size={24}>A relaxed chat with your coach</H1>
          <T c={t.ink2} lh={1.5}>
            About 8 minutes. Your coach will ask a few questions and play a barista and a classmate. Just answer the way you normally would. This is where your level comes from.
          </T>
        </View>
      ) : (
        <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 6 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
          {convo.bubbles.slice(-6).map((b, i) => (
            <ChatBubble key={`${convo.bubbles.length}-${i}`} who={b.who} text={b.text} />
          ))}
        </ScrollView>
      )}
      <View style={{ flex: convo.started ? undefined : 1, justifyContent: 'center', paddingVertical: 8 }}>
        <VoicePanel convo={convo} size={convo.started ? 132 : 180} idleLabel="Tap the orb to begin" />
      </View>
    </Screen>
  );
}
