import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { findLesson, LEVELS } from "@/content";
import { currentLevel, nextLesson, XP } from "@/game/rules";
import { useApp } from "@/store/useApp";
import { useTheme } from "@/theme/useTheme";
import { AvatarSvg } from "@/ui/AvatarSvg";
import { Btn, Eyebrow, Pill, Screen, T } from "@/ui/kit";
import { useReduceMotion } from "@/ui/Orb";
import { goHome } from "@/ui/nav";

const UNLOCKS: Record<number, string> = {
  2: "a new hair style",
  3: "neon headphones",
  4: "a campus hoodie",
  5: "a blazer",
  6: "a gold microphone",
};

function Confetti() {
  const t = useTheme();
  const reduce = useReduceMotion();
  const fall = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return fall.setValue(1);
    Animated.timing(fall, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [reduce, fall]);
  const bits: [string, string, number, number, number, number, boolean][] = [
    ["10%", "14%", 14, 14, 20, 0, false],
    ["78%", "19%", 12, 12, 0, 1, true],
    ["23%", "30%", 10, 18, -30, 2, false],
    ["82%", "36%", 16, 8, 0, 3, false],
    ["15%", "71%", 12, 12, 45, 4, false],
    ["80%", "76%", 10, 10, 0, 0, true],
    ["50%", "9%", 10, 16, 15, 3, false],
    ["62%", "84%", 14, 8, -20, 2, false],
  ];
  const colors = [t.sky, t.mint, t.brand, t.lemon, t.grape];
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      {bits.map(([left, top, w, h, rot, c, round], i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: left as any,
            top: top as any,
            width: w,
            height: h,
            borderRadius: round ? 99 : 2,
            backgroundColor: colors[c],
            opacity: fall,
            transform: [
              {
                translateY: fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-140 - i * 20, 0],
                }),
              },
              { rotate: `${rot}deg` },
            ],
          }}
        />
      ))}
    </View>
  );
}

export default function LevelUp() {
  const t = useTheme();
  const router = useRouter();
  const { level, mission, done: doneId, from } = useLocalSearchParams<{
    level?: string;
    from?: string;
    mission?: string;
    done?: string;
  }>();
  const xp = useApp((s) => s.xp);
  const placement = useApp((s) => s.placement);
  const done = useApp((s) => s.done);
  const set = useApp((s) => s.set);
  const next = nextLesson(currentLevel(placement, done), done);
  const n = Number(level);
  const isLevel = !!level && n >= 2 && n <= 6;
  const missionTitle = mission
    ? findLesson(mission)?.lesson.mission.title
    : undefined;
  const finished = doneId ? findLesson(doneId) : undefined;
  const isDone = !isLevel && !!finished;
  const replayId = isDone ? doneId : isLevel ? from : undefined;
  const lastRound = useApp((s) => [...s.sessions].reverse().find((x) => x.lessonId === replayId));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Confetti />
      <Screen scroll={false} gap={20}>
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
          }}
        >
          <Eyebrow c={t.lemonText}>
            {isLevel ? "BOSS BATTLE PASSED" : isDone ? "LESSON COMPLETE" : "MISSION COMPLETE"}
          </Eyebrow>
          <View
            style={{
              width: 232,
              height: 232,
              borderRadius: 999,
              backgroundColor: t.lemonTint,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AvatarSvg size={200} ring={t.lemon} ringWidth={4} cheer />
          </View>
          <T size={36} w="bold" center lh={1.1} accessibilityRole="header">
            {isLevel ? `Level ${n} unlocked!` : isDone ? "Nice work!" : `+${XP.mission} XP`}
          </T>
          <T size={16} c={t.ink2} center>
            {isLevel
              ? `${LEVELS[n - 1].name} is open. +${XP.boss} XP`
              : isDone
                ? `You finished "${finished!.lesson.title}". Your mission is waiting on the Coach tab: ${finished!.lesson.mission.title.toLowerCase()}.`
              : missionTitle
                ? `You did it for real: ${missionTitle.toLowerCase()}.`
                : "You took it into the real world."}
          </T>
          <Pill
            label={isLevel ? `New item: ${UNLOCKS[n]}` : `${xp} XP total`}
            c={t.mintText}
          />
        </View>
        <View style={{ gap: 8 }}>
          <Btn
            label={`Next lesson: ${next.title}`}
            kind="lemon"
            onPress={() => {
              set({ remindDay: "" });
              router.replace(`/lesson/${next.id}`);
            }}
          />
          {replayId && findLesson(replayId) ? (
            <Btn label="Practice this lesson again" kind="outline" height={50} onPress={() => router.replace(`/lesson/${replayId}/roleplay${lastRound ? `?again=${lastRound.id}` : ''}`)} />
          ) : null}
          <Btn label="Back to home" kind="ghost" height={44} onPress={() => goHome(router)} />
        </View>
      </Screen>
    </View>
  );
}
