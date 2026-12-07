import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { BADGES, currentLevel, DAY, dayKey, streakOf, wardrobeCount, WARDROBE_TOTAL } from '@/game/rules';
import { freezeLeft, useApp } from '@/store/useApp';
import { accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { AvatarSvg } from '@/ui/AvatarSvg';
import { Btn, Card, H1, Row, Screen, T } from '@/ui/kit';

export default function Progress() {
  const t = useTheme();
  const router = useRouter();
  const { placement, done, xp, days, freezes, missions, badges } = useApp();
  const level = currentLevel(placement, done);
  const missionsDone = Object.values(missions).filter((m) => m === 'done').length;
  const left = freezeLeft(freezes);

  // Monday to Sunday of the current week.
  const now = new Date();
  const monday = now.getTime() - ((now.getDay() + 6) % 7) * DAY;
  const week = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
    const key = dayKey(monday + i * DAY);
    return { label, key, active: days.includes(key), frozen: freezes.includes(key), today: key === dayKey() };
  });

  const stats: [string, string, string][] = [
    [`Lv ${level}`, `${xp} XP`, t.grapeText],
    [String(streakOf(days, freezes)), 'Day streak', t.lemonText],
    [String(missionsDone), 'Missions done', t.mintText],
  ];

  return (
    <Screen gap={16} top={24}>
      <H1>Progress</H1>
      <Row style={{ alignItems: 'stretch' }}>
        {stats.map(([big, small, color]) => (
          <Card key={small} pad={14} radius={16} style={{ flex: 1 }}>
            <T size={22} w="bold" c={color}>
              {big}
            </T>
            <T size={12} c={t.ink2}>
              {small}
            </T>
          </Card>
        ))}
      </Row>

      <Card>
        <T size={14} w="semibold" style={{ marginBottom: 12 }}>
          This week
        </T>
        <Row gap={6} style={{ justifyContent: 'space-between' }}>
          {week.map((d) => (
            <View key={d.key} style={{ alignItems: 'center', gap: 6, flex: 1 }} accessibilityLabel={`${d.key}: ${d.active ? 'practiced' : d.frozen ? 'streak freeze used' : 'no practice'}`}>
              <View
                style={[
                  { width: 30, height: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
                  d.active ? { backgroundColor: t.lemon } : d.frozen ? { borderWidth: 2, borderColor: t.sky, borderStyle: 'dashed' } : d.today ? { borderWidth: 2, borderColor: t.lemon } : { backgroundColor: t.surface2 },
                ]}>
                {d.frozen && !d.active ? (
                  <T size={11} w="bold" c={t.skyText}>
                    F
                  </T>
                ) : null}
              </View>
              <T size={12} c={t.ink2}>
                {d.label}
              </T>
            </View>
          ))}
        </Row>
        <T size={12} c={t.ink3} style={{ marginTop: 10 }}>
          {left} streak freeze left this week. A missed day will not wipe your streak.
        </T>
      </Card>

      <T size={16} w="semibold">
        Badges
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {BADGES.map((b) => {
          const got = !!badges[b.id];
          const a = accent(t, b.color);
          return (
            <Card key={b.id} pad={12} radius={16} border={got ? (a.fill as string) : t.surface2} style={{ width: '31.5%', alignItems: 'center' }}>
              <View
                style={[
                  { width: 34, height: 34, marginTop: 6, marginBottom: 12, borderRadius: 10, transform: [{ rotate: '45deg' }] },
                  got ? { backgroundColor: a.fill as string } : { borderWidth: 2, borderColor: t.lineStrong, borderStyle: 'dashed' },
                ]}
              />
              <T size={12} w="semibold" c={got ? t.ink : t.ink3} center lh={1.3}>
                {b.label}
              </T>
              <T size={11} c={t.ink3} center lh={1.3} style={{ marginTop: 4 }}>
                {got ? 'Earned' : b.how}
              </T>
            </Card>
          );
        })}
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <AvatarSvg size={48} ringWidth={2} />
        <View style={{ flex: 1 }}>
          <T w="semibold">Avatar wardrobe</T>
          <T size={13} c={t.ink2}>
            {wardrobeCount(level, badges)} of {WARDROBE_TOTAL} items unlocked
          </T>
        </View>
        <Btn label="Open" kind="ghost" height={44} onPress={() => router.push('/avatar?edit=1')} style={{ paddingHorizontal: 10 }} />
      </Card>
    </Screen>
  );
}
