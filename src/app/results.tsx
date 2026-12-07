import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { LEVELS } from '@/content';
import { focusAreas, GROUPS, pathAdvice, strengths } from '@/kpi/insights';
import { useApp } from '@/store/useApp';
import { accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Bar, Btn, Card, Eyebrow, Row, Screen, T } from '@/ui/kit';
import { buildBrief } from '@/coach/brief';
import { CoachAvatar } from '@/ui/CoachAvatar';
import { speak } from '@/voice/speech';
import { praiseFacts, praiseLine } from '@/kpi/praise';

export default function Results() {
  const t = useTheme();
  const router = useRouter();
  const app = useApp();
  const { sessions, baselineId, placement, set, voice, profile } = app;
  const base = sessions.find((s) => s.id === baselineId);
  const brief = buildBrief(app);
  const [talking, setTalking] = useState(false);
  const cancel = useRef(() => {});
  const level = LEVELS[placement - 1];
  const fs = base ? praiseFacts(base.turns) : [];
  const summary = base
    ? [
        `Great work, ${profile.name || 'friend'}! ${praiseLine(fs).replace(/^Nice work: you/, 'You')}`,
        `You're starting at Level ${placement}, ${level.name}.`,
        brief.tip ? `The one thing we'll work on first: ${brief.tip.tip}` : '',
        `I'd start with "${brief.next.title}".`,
      ]
        .filter(Boolean)
        .join(' ')
    : '';
  useEffect(() => () => cancel.current(), []);
  if (!base) return <Redirect href="/diagnostic" />;
  const hear = () => {
    cancel.current();
    setTalking(true);
    cancel.current = speak(summary, voice, () => setTalking(false));
  };
  const start = (lessonId?: string) => {
    cancel.current();
    set({ onboarded: true });
    router.replace('/(tabs)');
    if (lessonId) setTimeout(() => router.push(`/lesson/${lessonId}`), 0);
  };

  return (
    <Screen
      footer={
        <>
          <Btn label={`Start "${brief.next.title}" now`} onPress={() => start(brief.next.id)} />
          <Btn label="Go to my home screen" kind="outline" height={50} onPress={() => start()} />
        </>
      }>
      <Eyebrow>YOUR CHECK-IN RESULTS</Eyebrow>
      <Card pad={16} radius={20} border={t.brand} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <CoachAvatar state={talking ? 'speaking' : 'idle'} speaking={talking} size={64} onPress={hear} label="Hear your coach's summary" />
        <View style={{ flex: 1, gap: 4 }}>
          <T size={12} w="bold" c={t.brandText}>
            FROM YOUR COACH
          </T>
          <T size={14} lh={1.5}>
            {summary}
          </T>
          <Btn label={talking ? 'Playing...' : 'Hear it'} kind="ghost" height={32} onPress={hear} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </View>
      </Card>
      <Card pad={22} radius={24} border={t.sky} borderWidth={2} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <T size={13} c={t.ink2}>
            You start at
          </T>
          <T size={30} w="bold">
            Level {placement}
          </T>
          <T size={16} w="semibold" c={t.skyText}>
            {level.name}
          </T>
        </View>
        <View style={{ alignItems: 'center' }}>
          <T size={44} w="bold" c={t.mintText}>
            {base.ci ?? '–'}
          </T>
          <T size={12} c={t.ink2}>
            Confidence Index
          </T>
        </View>
      </Card>
      <View style={{ gap: 12 }}>
        {GROUPS.map((g) => {
          const score = base.groups[g.key];
          return (
            <View key={g.key}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <T size={14}>{g.label}</T>
                <T size={14} c={t.ink2}>
                  {score ?? 'Not measured'}
                </T>
              </Row>
              <Bar value={score ?? 0} color={accent(t, g.color).fill as string} />
            </View>
          );
        })}
      </View>
      <Row gap={10} style={{ alignItems: 'stretch' }}>
        <Card pad={14} radius={16} style={{ flex: 1 }}>
          <T size={12} w="bold" c={t.mintText}>
            STRENGTHS
          </T>
          {strengths(base.groups, base.kpis).map((s) => (
            <T key={s} size={14} style={{ marginTop: 8 }}>
              {s}
            </T>
          ))}
        </Card>
        <Card pad={14} radius={16} style={{ flex: 1 }}>
          <T size={12} w="bold" c={t.lemonText}>
            FOCUS AREAS
          </T>
          {focusAreas(base.groups, base.kpis).map((s) => (
            <T key={s} size={14} style={{ marginTop: 8 }}>
              {s}
            </T>
          ))}
        </Card>
      </Row>
      <T size={14} c={t.ink2} lh={1.5}>
        {pathAdvice(base.groups, level.name, placement)}
      </T>
      {base.kpis.turns > 0 && base.turns.every((x) => x.typed) ? (
        <T size={13} c={t.ink3}>
          You typed your replies, so pace and pauses could not be measured and we started you at Level 2 at most. Retake the check-in by voice any time from Settings.
        </T>
      ) : null}
    </Screen>
  );
}
