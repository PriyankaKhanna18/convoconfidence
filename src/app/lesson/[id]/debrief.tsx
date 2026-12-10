import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useAiReady } from '@/ai/client';
import { feedbackWords } from '@/convo/feedback';
import { View } from 'react-native';
import { findLesson } from '@/content';
import { asksBack } from '@/kpi/compute';
import { debriefNotes } from '@/kpi/insights';
import { currentLevel, XP } from '@/game/rules';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';
import { LessonHeader } from '@/ui/nav';

export default function Debrief() {
  const t = useTheme();
  const router = useRouter();
  const { id, s } = useLocalSearchParams<{ id: string; s: string }>();
  const { profile, sessions, setFelt, setNotes, completeLesson, done, placement, accentPractice } = useApp();
  const aiOn = useAiReady();
  const [how, setHow] = useState(false);
  const [writing, setWriting] = useState(false);
  const ref = findLesson(id);
  const session = sessions.find((x) => x.id === s);
  const needsNotes = !!ref && !!session && aiOn && !session.notes;

  // Ask Cohere to word the feedback once per session. The rules-based notes show meanwhile and on any failure.
  useEffect(() => {
    if (!needsNotes || !ref || !session) return;
    let alive = true;
    setWriting(true);
    feedbackWords(session.turns, session.kpis, `${ref.lesson.title}. ${ref.lesson.rule}`, ref.lesson.phrases)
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
  const rules = debriefNotes(session.groups, k, lesson.better.natural);
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const notes = session.notes ? { well: cap(session.notes.well), next: cap(session.notes.next) } : { well: cap(rules.well), next: cap(rules.next) };
  const firstTime = !done[id];
  const rounds = sessions.filter((x) => x.lessonId === id && x.at <= session.at);
  const before = rounds.length > 1 ? rounds[rounds.length - 2].kpis : undefined;
  const was = (v: number | null | undefined, f: (n: number) => string) => (before && v != null ? ` · last time ${f(v)}` : '');

  const tiles: [string, string, string, string][] = [
    [k.latencyS == null ? '–' : `${k.latencyS.toFixed(1)} s`, 'Time to reply', `Goal under 1.0${was(before?.latencyS, (n) => `${n.toFixed(1)} s`)}`, t.brandText],
    [k.fillersPer100 == null ? '–' : String(k.fillersPer100), 'Fillers per 100 words', k.fillersPer100 == null ? 'Not measured' : `Goal under 4${was(before?.fillersPer100, String)}`, t.mintText],
    [askable.length ? `${asked} of ${askable.length}` : `${k.wordsPerTurn}`, askable.length ? 'Asked back' : 'Words per turn', askable.length ? 'Goal over half' : 'Goal 8 to 40', t.skyText],
  ];

  const again = () => router.replace(`/lesson/${id}/roleplay?again=${session.id}`);

  const finish = () => {
    const lvl = currentLevel(placement, done);
    completeLesson(id);
    if (isBoss && firstTime && ref.level.n === lvl && lvl < 6) return router.replace(`/levelup?level=${lvl + 1}&from=${id}`);
    router.replace(`/levelup?done=${id}`);
  };

  return (
    <Screen gap={16} top={24} footer={
        <>
          <Btn label={firstTime ? `Accept mission and finish lesson` : 'Finish lesson'} onPress={finish} />
          <Btn label="Practice the scene again" kind="outline" height={50} onPress={again} />
        </>
      }>
      <LessonHeader step={3} title={lesson.title} />
      <Eyebrow>FEEDBACK{firstTime ? ` · +${isBoss ? XP.boss : XP.lesson} XP` : ''}</Eyebrow>
      <H1>Nice work, {profile.name}!</H1>
      {rounds.length > 1 ? (
        <T size={13} c={t.ink3}>
          Round {rounds.length} of this scene.
        </T>
      ) : null}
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
      <Btn label={how ? 'Hide how we measured this' : 'How we measured this'} kind="ghost" height={36} onPress={() => setHow(!how)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      {how ? (
        <Card pad={14} radius={14}>
          <T size={13} c={t.ink2} lh={1.5}>
            Time to reply: from the moment the other voice stopped to the moment your microphone picked up your voice. Typed replies are left out.{'\n'}
            Fillers: "um", "uh" and similar, counted from a transcript that keeps them. Some browsers remove them, so it shows "Not measured" when we can't count them fairly.{'\n'}
            Asked back: replies where you asked the other person a question, in moments where that fits.
          </T>
        </Card>
      ) : null}
      <Card>
        <T size={14} lh={1.5}>
          <T size={14} w="bold" c={t.mintText}>
            What went well:{' '}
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
      <Card pad={18} radius={20} border={t.mint} borderWidth={2} style={{ gap: 8 }}>
        <T size={12} w="bold" c={t.mintText}>
          YOUR REAL-WORLD MISSION · +{XP.mission} XP WHEN DONE
        </T>
        <T size={18} w="bold">
          {lesson.mission.title}
        </T>
        <T size={14} lh={1.5}>
          {lesson.mission.task}
        </T>
        <T size={13} c={t.ink2} lh={1.5}>
          Easier version: {lesson.mission.easier}
        </T>
        <T size={12} c={t.ink3} lh={1.5}>
          Do it in the next few days. Your coach will remind you on the Coach tab and ask how it went. Never record the other person.
        </T>
      </Card>
      {accentPractice ? (
        <Card onPress={() => router.push(`/accent?lesson=${id}`)} label="Practice the sounds in this lesson">
          <T size={14} w="bold" c={t.grapeText}>
            Accent practice
          </T>
          <T size={13} c={t.ink2} style={{ marginTop: 4 }}>
            Say this lesson's phrases and see which words an American listener would catch.
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}
