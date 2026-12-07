import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { DIAGNOSTIC, findLesson, LEVELS } from "@/content";
import {
  currentLevel,
  dayKey,
  levelProgress,
  nextLesson,
  streakOf,
  XP,
} from "@/game/rules";
import { useAiSource } from "@/ai/cohere";
import { Session, useApp } from "@/store/useApp";
import { useTheme } from "@/theme/useTheme";
import { AvatarSvg } from "@/ui/AvatarSvg";
import { Bar, Btn, Card, ChatBubble, Pill, Row, Screen, T } from "@/ui/kit";
import { VoicePanel } from "@/ui/VoicePanel";
import { useConversation } from "@/voice/useConversation";

/** "Talk to the coach any time": a short open chat, scored like any other session. */
function FreeTalk({ onSaved }: { onSaved: (s: Session) => void }) {
  const { profile, missions, addSession } = useApp();
  const lines = useMemo(() => {
    const name = profile.name || "there";
    const pending = Object.keys(missions).find((id) => missions[id] === "todo");
    const pool = DIAGNOSTIC.freeTalk.slice(1);
    const start = Math.floor(Math.random() * pool.length);
    const picks = [0, 1, 2].map((i) => pool[(start + i) % pool.length]);
    const opener = pending
      ? `Hey ${name}! Last time I gave you a mission: ${findLesson(pending)?.lesson.mission.title.toLowerCase()}. How did it go?`
      : DIAGNOSTIC.freeTalk[0].replace("{name}", name);
    return [
      opener,
      ...picks.map(
        (p, i) =>
          `${DIAGNOSTIC.acks[(start + i) % DIAGNOSTIC.acks.length]} ${p}`,
      ),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const convo = useConversation({
    lines,
    askBack: lines.map(() => false),
    noise: "off",
    ai: {
      character:
        "a friendly, encouraging conversation coach having a relaxed chat",
      setting: "A casual one-to-one chat inside the practice app.",
      learner: profile.name,
    },
    onDone: (turns) => {
      if (turns.length)
        onSaved(
          addSession({
            kind: "free",
            title: "Chat with coach",
            turns,
            felt: null,
          }),
        );
    },
  });

  return (
    <View style={{ gap: 12, paddingTop: 10 }}>
      <VoicePanel convo={convo} idleLabel="Tap to talk to your coach" />
      {convo.started ? (
        <View style={{ gap: 8 }}>
          {convo.bubbles.slice(-2).map((b, i) => (
            <ChatBubble
              key={`${convo.bubbles.length}-${i}`}
              who={b.who}
              text={b.text}
            />
          ))}
          {convo.turnCount > 0 ? (
            <Btn
              label="End chat"
              kind="outline"
              height={44}
              onPress={convo.endNow}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Coach() {
  const t = useTheme();
  const router = useRouter();
  const {
    profile,
    placement,
    done,
    xp,
    days,
    freezes,
    missions,
    remindDay,
    set,
  } = useApp();
  const aiOn = !!useAiSource();
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState<Session | null>(null);

  const level = currentLevel(placement, done);
  const prog = levelProgress(level, done);
  const lesson = nextLesson(level, done);
  const ref = findLesson(lesson.id)!;
  const streak = streakOf(days, freezes);
  const pending = Object.keys(missions)
    .filter((id) => missions[id] === "todo")
    .pop();
  const mission = pending ? findLesson(pending)?.lesson.mission : undefined;

  return (
    <Screen top={24}>
      <Row gap={12}>
        <AvatarSvg size={52} ringWidth={2} />
        <View style={{ flex: 1 }}>
          <T size={20} w="bold">
            Hi {profile.name}
          </T>
          <T size={13} c={t.ink2}>
            Level {level} · {LEVELS[level - 1].name}
          </T>
        </View>
        <Pill label={`${streak} day streak`} c={t.lemonText} />
      </Row>
      {remindDay && remindDay <= dayKey() ? (
        <Card
          border={t.lemon}
          onPress={() => {
            set({ remindDay: "" });
            router.push(
              `/lesson/${nextLesson(currentLevel(placement, done), done).id}`,
            );
          }}
        >
          <T size={14} w="bold" c={t.lemonText}>
            You asked for a reminder
          </T>
          <T size={13} c={t.ink2} style={{ marginTop: 4 }} lh={1.45}>
            Your next lesson is ready. Tap to start it.
          </T>
        </Card>
      ) : null}
      {!aiOn ? (
        <Card border={t.sky} onPress={() => router.push("/ai-key")}>
          <T size={14} w="bold" c={t.skyText}>
            Turn on your AI coach
          </T>
          <T size={13} c={t.ink2} style={{ marginTop: 4 }} lh={1.45}>
            Enter your Cohere API key so the coach answers what you actually
            say. Tap to add it.
          </T>
        </Card>
      ) : null}

      <View>
        <Row style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <T size={12} c={t.ink2}>
            {xp} XP
          </T>
          <T size={12} c={t.ink2}>
            {level < 6
              ? `${prog.total - prog.finished} lessons to Level ${level + 1}`
              : `${prog.finished} of ${prog.total} lessons`}
          </T>
        </Row>
        <Bar value={prog.fraction * 100} color={t.grape} />
      </View>

      <FreeTalk
        key={round}
        onSaved={(s) => {
          setSaved(s);
          setRound((r) => r + 1);
        }}
      />

      {saved ? (
        <Card
          radius={16}
          pad={14}
          border={t.mint}
          style={{ gap: 4 }}
          onPress={() => router.push(`/history?id=${saved.id}`)}
          label="Open the saved chat"
        >
          <T size={12} w="bold" c={t.mintText}>
            CHAT SAVED
            {saved.ci != null ? ` · CONFIDENCE INDEX ${saved.ci}` : ""}
          </T>
          <T size={14}>
            {saved.best ??
              `${saved.kpis.words} words across ${saved.kpis.turns} turns. Tap to see the transcript.`}
          </T>
        </Card>
      ) : null}

      <Card
        onPress={() => router.push(`/lesson/${lesson.id}`)}
        pad={18}
        radius={20}
        style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: ref.isBoss ? t.lemon : t.sky,
          }}
        />
        <View style={{ flex: 1 }}>
          <T size={12} w="bold" c={ref.isBoss ? t.lemonText : t.skyText}>
            {ref.isBoss
              ? `BOSS BATTLE · +${XP.boss} XP`
              : "TODAY'S LESSON · 8 MIN"}
          </T>
          <T size={16} w="semibold" style={{ marginTop: 4 }}>
            {lesson.title}
          </T>
        </View>
        <Svg width={20} height={20} viewBox="0 0 20 20">
          <Path
            d="M7 4 L13 10 L7 16"
            strokeWidth={2.5}
            fill="none"
            stroke={t.ink3}
          />
        </Svg>
      </Card>

      {mission && pending ? (
        <Card
          onPress={() => router.push(`/lesson/${pending}/mission`)}
          pad={18}
          radius={20}
          style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              backgroundColor: t.mint,
            }}
          />
          <View style={{ flex: 1 }}>
            <T size={12} w="bold" c={t.mintText}>
              YOUR MISSION · +{XP.mission} XP
            </T>
            <T size={16} w="semibold" style={{ marginTop: 4 }}>
              {mission.title}
            </T>
          </View>
        </Card>
      ) : (
        <Card
          pad={18}
          radius={20}
          style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: t.mint,
              borderStyle: "dashed",
            }}
          />
          <View style={{ flex: 1 }}>
            <T size={12} w="bold" c={t.mintText}>
              YOUR MISSION · +{XP.mission} XP
            </T>
            <T size={14} c={t.ink2} style={{ marginTop: 4 }}>
              Finish today's lesson to unlock a real-world mission.
            </T>
          </View>
        </Card>
      )}
    </Screen>
  );
}
