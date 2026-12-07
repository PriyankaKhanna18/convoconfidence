import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useServerAi } from '@/ai/client';
import { Brief, buildBrief } from '@/coach/brief';
import { findLesson } from '@/content';
import { coachChatPlan } from '@/convo/plan';
import { dayKey, levelProgress, streakOf, XP } from '@/game/rules';
import { GROUPS } from '@/kpi/insights';
import { Session, useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { AvatarSvg } from '@/ui/AvatarSvg';
import { Bar, Btn, Card, ChatBubble, Pill, Row, Screen, T } from '@/ui/kit';
import { VoicePanel } from '@/ui/VoicePanel';
import { useConversation } from '@/voice/useConversation';

const label = (k: string | null) => GROUPS.find((g) => g.key === k)?.label.toLowerCase() ?? '';

function openerFor(name: string, b: Brief, firstChat: boolean): string {
  const m = b.missions[0];
  if (m) return `Hey ${name}! Last time you took on a mission: ${m.title.replace(/\.$/, '').toLowerCase()}. How did it go?`;
  if (firstChat && b.strongest && b.weakest)
    return `Hi ${name}! I looked at your check-in. Your ${label(b.strongest)} is a real strength, and together we'll work on ${label(b.weakest)}. Before we dive in, what's a conversation coming up that you'd like to feel ready for?`;
  if (b.daysSinceLast != null && b.daysSinceLast >= 3) return `Hey ${name}, welcome back! It's been a few days. What have you been up to?`;
  return `Hey ${name}! Good to see you. What's on your mind today?`;
}

/** Talk to the coach any time: a real back-and-forth that ends with a recommendation. */
function CoachChat({ brief, onSaved }: { brief: Brief; onSaved: (s: Session) => void }) {
  const { profile, sessions, addSession } = useApp();
  const firstChat = !sessions.some((s) => s.kind === 'free');
  const plan = useMemo(() => coachChatPlan(profile, brief, openerFor(profile.name || 'there', brief, firstChat)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const convo = useConversation({
    plan,
    onDone: (turns, { recommended }) => {
      if (turns.length) onSaved(addSession({ kind: 'free', title: 'Chat with coach', turns, felt: null, recommended: recommended ?? brief.next.id }));
    },
  });

  return (
    <View style={{ gap: 12, paddingTop: 4 }}>
      <VoicePanel convo={convo} size={convo.started ? 132 : 150} idleLabel="Tap your coach to talk" />
      {convo.started ? (
        <View style={{ gap: 8 }}>
          {convo.bubbles.slice(-3).map((b, i) => (
            <ChatBubble key={`${convo.bubbles.length}-${i}`} who={b.who} text={b.text} />
          ))}
          {convo.turnCount > 0 && !convo.finished ? <Btn label="End chat" kind="outline" height={44} onPress={convo.endNow} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function Chevron() {
  const t = useTheme();
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Path d="M7 4 L13 10 L7 16" strokeWidth={2.5} fill="none" stroke={t.ink3} />
    </Svg>
  );
}

export default function Coach() {
  const t = useTheme();
  const router = useRouter();
  const app = useApp();
  const { profile, done, xp, days, freezes, missionSnooze, completeMission, snoozeMission, accentPractice } = app;
  const aiChecked = useServerAi((s) => s.checked);
  const aiReady = useServerAi((s) => s.ready);
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState<Session | null>(null);
  const brief = useMemo(() => buildBrief(app), [app.sessions, app.placement, app.done, app.missions]); // eslint-disable-line react-hooks/exhaustive-deps
  const briefAtStart = useRef(brief);

  const prog = levelProgress(brief.level, done);
  const streak = streakOf(days, freezes);
  const today = dayKey();
  const dueMissions = brief.missions.filter((m) => !(missionSnooze[m.id] && missionSnooze[m.id] > today));
  const rec = saved?.recommended ? findLesson(saved.recommended) : undefined;

  return (
    <Screen top={24}>
      <Row gap={12}>
        <AvatarSvg size={52} ringWidth={2} />
        <View style={{ flex: 1 }}>
          <T size={20} w="bold">
            Hi {profile.name}
          </T>
          <T size={13} c={t.ink2}>
            Level {brief.level} · {brief.levelName} · {xp} XP
          </T>
        </View>
        <Pill label={`${streak} day streak`} c={t.lemonText} />
      </Row>

      {dueMissions.map((m) => (
        <Card key={m.id} border={t.mint} borderWidth={2} style={{ gap: 10 }}>
          <T size={12} w="bold" c={t.mintText}>
            MISSION REMINDER · +{XP.mission} XP
          </T>
          <T size={16} w="semibold" lh={1.35}>
            {m.title}
          </T>
          <T size={13} c={t.ink2}>
            Did you get a chance to do it?
          </T>
          <Row>
            <Btn
              label="I did it!"
              kind="mint"
              height={44}
              style={{ flex: 1 }}
              onPress={() => {
                completeMission(m.id);
                router.push(`/levelup?mission=${m.id}`);
              }}
            />
            <Btn label="Not yet" kind="outline" height={44} style={{ flex: 1 }} onPress={() => snoozeMission(m.id)} />
          </Row>
          <Btn label="See the mission" kind="ghost" height={32} onPress={() => router.push(`/lesson/${m.id}/mission`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </Card>
      ))}

      <Card pad={18} radius={20} style={{ gap: 12 }}>
        <T size={12} w="bold" c={t.skyText}>
          TODAY'S PLAN
        </T>
        <Card
          pad={14}
          radius={16}
          onPress={() => router.push(`/lesson/${brief.next.id}`)}
          label={`Start lesson ${brief.next.title}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: 'none' }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: brief.next.isBoss ? t.lemon : t.sky }} />
          <View style={{ flex: 1 }}>
            <T size={12} w="bold" c={brief.next.isBoss ? t.lemonText : t.skyText}>
              {brief.next.isBoss ? `BOSS BATTLE · +${XP.boss} XP` : 'NEXT LESSON · QUICK CHAT'}
            </T>
            <T size={15} w="semibold" style={{ marginTop: 2 }}>
              {brief.next.title}
            </T>
          </View>
          <Chevron />
        </Card>
        {brief.focus ? (
          <Card pad={14} radius={16} onPress={() => router.push(`/lesson/${brief.focus!.id}`)} label={`Start lesson ${brief.focus.title}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: 'none' }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.grape }} />
            <View style={{ flex: 1 }}>
              <T size={12} w="bold" c={t.grapeText}>
                FOR YOUR FOCUS AREA
              </T>
              <T size={15} w="semibold" style={{ marginTop: 2 }}>
                {brief.focus.title}
              </T>
              <T size={12} c={t.ink2}>
                {brief.focus.reason}
              </T>
            </View>
            <Chevron />
          </Card>
        ) : null}
        {brief.tip ? (
          <View style={{ gap: 4 }}>
            <T size={13} w="bold">
              Coach tip
            </T>
            <T size={14} lh={1.5}>
              {brief.tip.tip}
            </T>
            <T size={12} c={t.ink3} lh={1.45}>
              Why: {brief.tip.why}
            </T>
          </View>
        ) : null}
        <View>
          <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
            <T size={12} c={t.ink2}>
              Level {brief.level}
            </T>
            <T size={12} c={t.ink2}>
              {brief.level < 6 ? `${prog.total - prog.finished} lessons to Level ${brief.level + 1}` : `${prog.finished} of ${prog.total} lessons`}
            </T>
          </Row>
          <Bar value={prog.fraction * 100} color={t.grape} />
        </View>
      </Card>

      <Card pad={18} radius={20} style={{ gap: 6 }}>
        <T size={12} w="bold" c={t.brandText}>
          TALK WITH YOUR COACH
        </T>
        <T size={13} c={t.ink2} lh={1.45}>
          Hands-free, like a phone call. Talk about anything; your coach will give you tips and suggest what to practice next.
        </T>
        {aiChecked && !aiReady ? (
          <T size={12} c={t.lemonText}>
            Live AI replies are offline right now, so your coach will follow a guided script.
          </T>
        ) : null}
        <CoachChat
          key={round}
          brief={briefAtStart.current}
          onSaved={(s) => {
            setSaved(s);
            briefAtStart.current = buildBrief(useApp.getState());
            setRound((r) => r + 1);
          }}
        />
      </Card>

      {saved ? (
        <Card radius={16} pad={14} border={t.mint} style={{ gap: 8 }}>
          <T size={12} w="bold" c={t.mintText}>
            CHAT SAVED{saved.ci != null ? ` · CONFIDENCE INDEX ${saved.ci}` : ''}
          </T>
          <T size={14}>{saved.best ?? `${saved.kpis.words} words across ${saved.kpis.turns} turns.`}</T>
          {rec ? <Btn label={`Coach's pick: ${rec.lesson.title}`} kind="sky" height={46} onPress={() => router.push(`/lesson/${rec.lesson.id}`)} /> : null}
          <Btn label="See the transcript" kind="ghost" height={36} onPress={() => router.push(`/history?id=${saved.id}`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </Card>
      ) : null}

      <Card onPress={() => router.push('/practice')} pad={18} radius={20} label="Practice with a character" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: t.mint, alignItems: 'center', justifyContent: 'center' }}>
          <T size={24}>🎭</T>
        </View>
        <View style={{ flex: 1 }}>
          <T size={12} w="bold" c={t.mintText}>
            PRACTICE ANY SITUATION
          </T>
          <T size={15} w="semibold" style={{ marginTop: 2 }}>
            Barista, professor, receptionist and more
          </T>
        </View>
        <Chevron />
      </Card>

      {accentPractice ? (
        <Card onPress={() => router.push('/accent')} pad={18} radius={20} label="American accent practice" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: t.grape, alignItems: 'center', justifyContent: 'center' }}>
            <T size={24}>🗣️</T>
          </View>
          <View style={{ flex: 1 }}>
            <T size={12} w="bold" c={t.grapeText}>
              AMERICAN ACCENT PRACTICE
            </T>
            <T size={15} w="semibold" style={{ marginTop: 2 }}>
              Say a phrase, see what a listener hears
            </T>
          </View>
          <Chevron />
        </Card>
      ) : null}
    </Screen>
  );
}
