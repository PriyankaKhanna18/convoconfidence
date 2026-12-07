import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { debriefWords, useAiSource } from '@/ai/cohere';
import { View } from 'react-native';
import { findLesson } from '@/content';
import { asksBack } from '@/kpi/compute';
import { debriefNotes } from '@/kpi/insights';
import { currentLevel, XP } from '@/game/rules';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';

export default function Debrief() {
  const t = useTheme();
  const router = useRouter();
  const { id, s } = useLocalSearchParams<{ id: string; s: string }>();
  const { profile, sessions, setFelt, setNotes, completeLesson, done, placement } = useApp();
  const aiOn = !!useAiSource();
  const [writing, setWriting] = useState(false);
  const ref = findLesson(id);
  const session = sessions.find((x) => x.id === s);
  const needsNotes = !!ref && !!session && aiOn && !session.notes;

  // Ask Cohere to word the feedback once per session. The rules-based notes show meanwhile and on any failure.
  useEffect(() => {
    if (!needsNotes || !ref || !session) return;
    let alive = true;
    setWriting(true);
    debriefWords(session.turns, session.kpis, `${ref.lesson.title}. ${ref.lesson.rule}`)
      .then((n) => alive && setNotes(session.id, n))
      .catch(() => {})
      .finally(() => setWriting(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsNotes, session?.id]);

  if (!ref || !session) return <Redirect href="/(tabs)/lessons" />;
  const { lesson, isBoss } = ref;
  const k = session.kpis;
  const askable = session.turns.filter((x) => x.askBackNatural !== false);
  const asked = askable.filter((x) => asksBack(x.user)).length;
  const notes = session.notes ?? debriefNotes(session.groups, k, lesson.better.natural);
  const firstTime = !done[id];

  const tiles: [string, string, string, string][] = [
    [k.latencyS == null ? '–' : `${k.latencyS.toFixed(1)} s`, 'Time to reply', 'Goal under 1.0', t.brandText],
    [String(k.fillersPer100), 'Fillers per 100 words', 'Goal under 4', t.mintText],
    [askable.length ? `${asked} of ${askable.length}` : `${k.wordsPerTurn}`, askable.length ? 'Asked back' : 'Words per turn', askable.length ? 'Goal over half' : 'Goal 8 to 40', t.skyText],
  ];

  const finish = () => {
    const before = currentLevel(placement, done);
    completeLesson(id);
    if (isBoss && firstTime && ref.level.n === before && before < 6) return router.replace(`/levelup?level=${before + 1}&from=${id}`);
    router.replace(`/lesson/${id}/mission`);
  };

  return (
    <Screen gap={16} top={24}>
      <Eyebrow>DEBRIEF{firstTime ? ` · +${isBoss ? XP.boss : XP.lesson} XP` : ''}</Eyebrow>
      <H1>Nice work, {profile.name}!</H1>
      {session.best ? (
        <View style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: t.surface2, borderWidth: 1, borderColor: t.lemon }}>
          <T size={14} w="semibold" c={t.lemonText}>
            {session.best}
          </T>
        </View>
      ) : null}
      <Row style={{ alignItems: 'stretch' }}>
        {tiles.map(([big, label, goal, color]) => (
          <Card key={label} pad={12} radius={14} style={{ flex: 1 }}>
            <T size={22} w="bold" c={color}>
              {big}
            </T>
            <T size={12} c={t.ink2} style={{ marginTop: 4 }}>
              {label}
            </T>
            <T size={11} c={t.ink3} style={{ marginTop: 2 }}>
              {goal}
            </T>
          </Card>
        ))}
      </Row>
      <Card>
        <T size={14} lh={1.5}>
          <T size={14} w="bold" c={t.mintText}>
            You did well:{' '}
          </T>
          {notes.well}
        </T>
      </Card>
      <Card>
        <T size={14} lh={1.5}>
          <T size={14} w="bold" c={t.lemonText}>
            Try next:{' '}
          </T>
          {notes.next}
        </T>
      </Card>
      {aiOn ? (
        <T size={12} c={t.ink3}>
          {session.notes ? 'Feedback written by your AI coach. The numbers are measured on this device.' : writing ? 'Your AI coach is writing your feedback...' : 'Showing standard feedback. The AI coach could not be reached.'}
        </T>
      ) : null}
      <View style={{ gap: 8 }}>
        <T size={14} c={t.ink2}>
          How confident did that feel?
        </T>
        <Row gap={6}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} grow label={String(n)} on={session.felt === n} onPress={() => setFelt(session.id, n)} />
          ))}
        </Row>
        {session.ci != null ? (
          <T size={13} c={t.ink3}>
            Confidence Index for this session: {session.ci}
          </T>
        ) : null}
      </View>
      <T size={14} c={t.ink2}>
        Other ways to say it, pick your comfort level
      </T>
      <View style={{ gap: 8 }}>
        {(
          [
            ['Safe', lesson.better.safe, t.brandText],
            ['Natural', lesson.better.natural, t.mintText],
            ['Bold', lesson.better.bold, t.skyText],
          ] as const
        ).map(([label, text, color]) => (
          <Card key={label} radius={14} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
            <T size={14}>
              <T size={14} w="bold" c={color}>
                {label}
              </T>{' '}
              · "{text}"
            </T>
          </Card>
        ))}
      </View>
      <Btn label={isBoss && firstTime ? 'Save phrases and see what I unlocked' : 'Save phrases and get my mission'} onPress={finish} />
    </Screen>
  );
}
