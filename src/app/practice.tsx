import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useAiReady } from '@/ai/client';
import { DIFFICULTY, Difficulty, Persona, PERSONAS, Scenario } from '@/content/personas';
import { feedbackWords } from '@/convo/feedback';
import { customPlan, Plan, practicePlan } from '@/convo/plan';
import { currentLevel } from '@/game/rules';
import { debriefNotes } from '@/kpi/insights';
import { Session, useApp } from '@/store/useApp';
import { accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { MicCheck } from '@/ui/MicCheck';
import { Btn, Card, ChatBubble, Chip, Eyebrow, Field, H1, Row, Screen, T } from '@/ui/kit';
import { goHome, TopBar } from '@/ui/nav';
import { VoicePanel } from '@/ui/VoicePanel';
import { useConversation } from '@/voice/useConversation';

function Talk({ plan, onDone }: { plan: Plan; onDone: (s: Session) => void }) {
  const scroller = useRef<any>(null);
  const addSession = useApp((s) => s.addSession);
  const convo = useConversation({
    plan,
    onDone: (turns) => {
      if (turns.length) onDone(addSession({ kind: 'practice', title: plan.title, turns, felt: null }));
    },
  });
  return (
    <Screen
      scroll={false}
      gap={12}
      footer={convo.started ? <Btn label="End and get feedback" kind="sky" height={48} disabled={convo.turnCount === 0 || convo.finished} onPress={convo.endNow} /> : undefined}>
      <TopBar title={plan.title} />
      <T size={14} c={useTheme().ink2}>
        {plan.segments[0].setting} Your coach plays {plan.segments[0].speaker}.
      </T>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
        {convo.bubbles.map((b, i) => (
          <ChatBubble key={i} who={b.who} text={b.text} />
        ))}
      </ScrollView>
      <VoicePanel convo={convo} size={convo.started ? 112 : 150} idleLabel="Tap to start" compact />
    </Screen>
  );
}

function Result({ session, again }: { session: Session; again: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const aiOn = useAiReady();
  const setNotes = useApp((s) => s.setNotes);
  const stored = useApp((s) => s.sessions.find((x) => x.id === session.id)) ?? session;
  const k = stored.kpis;
  useEffect(() => {
    if (!aiOn || stored.notes) return;
    feedbackWords(stored.turns, k, stored.title).then((n) => setNotes(stored.id, n)).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rules = debriefNotes(stored.groups, k);
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const notes = stored.notes ?? { well: cap(rules.well), next: cap(rules.next) };
  const tiles: [string, string][] = [
    [k.latencyS == null ? '–' : `${k.latencyS.toFixed(1)} s`, 'Time to reply'],
    [String(k.wordsPerTurn), 'Words per turn'],
    [k.askBackRate == null ? '–' : `${Math.round(k.askBackRate * 100)}%`, 'Asked back'],
  ];
  return (
    <Screen gap={16} footer={<><Btn label="Practice again" onPress={again} /><Btn label="Back to home" kind="outline" height={50} onPress={() => goHome(router)} /></>}>
      <TopBar />
      <Eyebrow c={t.mintText}>PRACTICE COMPLETE</Eyebrow>
      <H1>{stored.title}</H1>
      {stored.best ? (
        <T size={14} w="semibold" c={t.lemonText}>
          {stored.best}
        </T>
      ) : null}
      <Row style={{ alignItems: 'stretch' }}>
        {tiles.map(([big, label]) => (
          <Card key={label} pad={12} radius={14} style={{ flex: 1 }}>
            <T size={22} w="bold" c={t.brandText}>
              {big}
            </T>
            <T size={12} c={t.ink2} style={{ marginTop: 4 }}>
              {label}
            </T>
          </Card>
        ))}
      </Row>
      <Card>
        <T size={14} lh={1.5}>
          <T size={14} w="bold" c={t.mintText}>
            What went well:{' '}
          </T>
          {cap(notes.well)}
        </T>
      </Card>
      <Card>
        <T size={14} lh={1.5}>
          <T size={14} w="bold" c={t.lemonText}>
            Try next:{' '}
          </T>
          {cap(notes.next)}
        </T>
      </Card>
      <Btn label="See the transcript" kind="ghost" height={36} onPress={() => router.push(`/history?id=${stored.id}`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
    </Screen>
  );
}

/** Practice with any character: pick who you're talking to, the situation and how hard it is. */
export default function Practice() {
  const t = useTheme();
  const { profile, placement, done } = useApp();
  const level = currentLevel(placement, done);
  const [persona, setPersona] = useState<Persona | 'custom' | null>(null);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [who, setWho] = useState('');
  const [situation, setSituation] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [result, setResult] = useState<Session | null>(null);
  const [round, setRound] = useState(0);

  const canStart = persona === 'custom' ? who.trim().length > 1 && situation.trim().length > 3 : !!scenario;
  const build = useMemo(
    () => () =>
      persona === 'custom'
        ? customPlan(who.trim(), situation.trim(), difficulty, profile, level)
        : persona && scenario
          ? practicePlan(persona, scenario, difficulty, profile, level)
          : null,
    [persona, scenario, who, situation, difficulty, profile, level],
  );

  if (result) return <Result session={result} again={() => { setResult(null); setPlan(build()); setRound((r) => r + 1); }} />;
  if (plan) return <Talk key={round} plan={plan} onDone={setResult} />;

  return (
    <Screen gap={16} footer={persona ? <Btn label="Start practice" disabled={!canStart} onPress={() => setPlan(build())} /> : undefined}>
      <TopBar onBack={persona ? () => { setPersona(null); setScenario(null); } : undefined} />
      <Eyebrow>PRACTICE</Eyebrow>
      <H1>{persona ? 'Set the scene' : 'Who do you want to talk to?'}</H1>
      {!persona ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {PERSONAS.map((p) => {
              const a = accent(t, p.color);
              return (
                <Card key={p.id} onPress={() => setPersona(p)} label={p.name} pad={14} radius={18} style={{ width: '47%', flexGrow: 1, gap: 6 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: a.tint as string, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={22}>{p.emoji}</T>
                  </View>
                  <T size={15} w="bold">
                    {p.name}
                  </T>
                  <T size={12} c={t.ink2} numberOfLines={2}>
                    {p.scenarios.map((s) => s.title).join(' · ')}
                  </T>
                </Card>
              );
            })}
          </View>
          <Card onPress={() => setPersona('custom')} label="Someone else" pad={14} radius={18} border={t.lineStrong} style={{ borderStyle: 'dashed' }}>
            <T size={15} w="bold">
              Someone else
            </T>
            <T size={12} c={t.ink2}>
              Describe who and what. For example: a bank teller, opening an account.
            </T>
          </Card>
        </>
      ) : (
        <>
          {persona === 'custom' ? (
            <>
              <Field label="Who is the other person?" value={who} onChangeText={setWho} placeholder="A bank teller" maxLength={60} />
              <Field label="What's the situation?" value={situation} onChangeText={setSituation} placeholder="I want to open a checking account" maxLength={160} />
            </>
          ) : (
            <View style={{ gap: 8 }}>
              <T size={14} c={t.ink2}>
                Situation with the {persona.name.toLowerCase()}
              </T>
              {persona.scenarios.map((s) => (
                <Chip key={s.id} label={s.title} sub={s.goals.join(' · ')} on={scenario?.id === s.id} onPress={() => setScenario(s)} />
              ))}
            </View>
          )}
          <View style={{ gap: 8 }}>
            <T size={14} c={t.ink2}>
              How should they be?
            </T>
            <Row style={{ alignItems: 'stretch' }}>
              {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                <Chip key={d} grow label={DIFFICULTY[d].label} sub={DIFFICULTY[d].sub} on={difficulty === d} onPress={() => setDifficulty(d)} />
              ))}
            </Row>
          </View>
          <MicCheck />
        </>
      )}
    </Screen>
  );
}
