import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { findLesson } from '@/content';
import { XP } from '@/game/rules';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Eyebrow, Screen, T } from '@/ui/kit';
import { goHome, TopBar } from '@/ui/nav';

/** A mission's details, and where the learner reports back. */
export default function Mission() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { missions, completeMission, snoozeMission } = useApp();
  const ref = findLesson(id);
  if (!ref) return <Redirect href="/(tabs)" />;
  const m = ref.lesson.mission;
  const isDone = missions[id] === 'done';

  return (
    <Screen
      footer={
        isDone ? (
          <Btn label="Back to home" kind="outline" onPress={() => goHome(router)} />
        ) : (
          <>
            <Btn
              label="I did it!"
              kind="mint"
              onPress={() => {
                completeMission(id);
                router.replace(`/levelup?mission=${id}`);
              }}
            />
            <Btn
              label="Not yet, remind me tomorrow"
              kind="outline"
              height={50}
              onPress={() => {
                snoozeMission(id);
                goHome(router);
              }}
            />
          </>
        )
      }>
      <TopBar />
      <Eyebrow c={t.mintText}>{isDone ? 'MISSION COMPLETE' : `REAL-WORLD MISSION · +${XP.mission} XP`}</Eyebrow>
      <T size={30} w="bold" lh={1.15} accessibilityRole="header">
        {m.title}
      </T>
      <Card pad={18} radius={20} border={t.mint} borderWidth={2}>
        <T lh={1.5}>{m.task}</T>
      </Card>
      <Card>
        <T size={14} c={t.ink2} lh={1.5}>
          <T size={14} w="bold">
            Easier version:{' '}
          </T>
          {m.easier}
        </T>
      </Card>
      <T size={13} c={t.ink3} lh={1.5}>
        From the lesson "{ref.lesson.title}". Never record the other person. Your coach will ask how it went.
      </T>
    </Screen>
  );
}
