import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LEVELS, lessonsOf } from '@/content';
import { currentLevel, levelProgress, nextLesson } from '@/game/rules';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Card, H1, Row, Screen, T } from '@/ui/kit';

export default function Lessons() {
  const t = useTheme();
  const router = useRouter();
  const { placement, done, phrases } = useApp();
  const level = currentLevel(placement, done);
  const [open, setOpen] = useState(level);
  const due = phrases.filter((p) => p.due <= Date.now()).length;

  return (
    <Screen gap={16} top={24}>
      <H1>Your path</H1>
      {LEVELS.map((l) => {
        const isCurrent = l.n === level;
        const locked = l.n > level;
        const prog = levelProgress(l.n, done);
        const complete = l.n < level || prog.finished === prog.total;
        const next = nextLesson(l.n, done);
        const status = locked
          ? l.n === level + 1
            ? `Locked · pass the Level ${level} boss battle`
            : 'Locked'
          : complete
            ? `Complete · ${l.units.length} of ${l.units.length} units`
            : `${prog.finished} of ${prog.total} lessons · in progress`;
        return (
          <Card key={l.n} radius={20} border={isCurrent ? t.sky : t.line} borderWidth={isCurrent ? 2 : 1}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open === l.n, disabled: locked }}
              disabled={locked}
              onPress={() => setOpen(open === l.n ? 0 : l.n)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: complete && !locked ? t.mint : isCurrent ? t.sky : t.surface2 }}>
                <T w="bold" c={locked ? t.ink3 : t.onFill}>
                  {l.n}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T size={16} w="semibold">
                  {l.name}
                </T>
                <T size={13} c={t.ink2}>
                  {status}
                </T>
              </View>
            </Pressable>
            {open === l.n && !locked ? (
              <View style={{ gap: 14, marginTop: 14 }}>
                <T size={13} c={t.ink2}>
                  {l.tagline}
                </T>
                {l.units.map((u, ui) => (
                  <View key={u.title} style={{ gap: 8 }}>
                    <T size={12} w="bold" c={t.ink3}>
                      UNIT {ui + 1} · {u.title.toUpperCase()}
                    </T>
                    {u.lessons.map((lesson) => {
                      const isDone = !!done[lesson.id];
                      const isNext = lesson.id === next.id && !isDone;
                      return (
                        <Pressable
                          key={lesson.id}
                          accessibilityRole="button"
                          onPress={() => router.push(`/lesson/${lesson.id}`)}
                          style={[
                            { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 12, paddingHorizontal: isNext ? 10 : 0 },
                            isNext ? { backgroundColor: t.surface2, borderWidth: 1, borderColor: t.sky } : null,
                          ]}>
                          <View
                            style={[
                              { width: 22, height: 22, borderRadius: 999 },
                              isDone ? { backgroundColor: t.mint } : isNext ? { borderWidth: 3, borderColor: t.sky } : { borderWidth: 2, borderColor: t.lineStrong },
                            ]}
                          />
                          <T size={14} w={isNext ? 'semibold' : 'regular'} c={isDone ? t.ink2 : isNext ? t.ink : t.ink3} style={{ flex: 1 }}>
                            {lesson.title}
                            {isNext ? ' · Start' : ''}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/lesson/${l.boss.id}`)}
                  style={[
                    { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: t.lemon },
                    next.id === l.boss.id && !done[l.boss.id] ? { backgroundColor: t.surface2 } : null,
                  ]}>
                  <View style={[{ width: 22, height: 22, borderRadius: 6 }, done[l.boss.id] ? { backgroundColor: t.lemon } : { borderWidth: 2, borderColor: t.lemon }]} />
                  <View style={{ flex: 1 }}>
                    <T size={14} w="semibold">
                      {l.boss.title}
                    </T>
                    {!done[l.boss.id] && next.id !== l.boss.id && l.n < 6 ? (
                      <T size={12} c={t.ink2}>
                        Feeling ready? Pass it to skip ahead to Level {l.n + 1}
                      </T>
                    ) : null}
                  </View>
                </Pressable>
                <T size={12} c={t.ink3}>
                  {lessonsOf(l).length - 1} lessons and a boss battle
                </T>
              </View>
            ) : null}
          </Card>
        );
      })}
      <Card radius={20} onPress={() => router.push('/review')} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T w="semibold">Phrase review</T>
          <T size={13} c={t.ink2}>
            {phrases.length === 0 ? 'Phrases from your lessons are saved here' : due > 0 ? `${due} ${due === 1 ? 'phrase' : 'phrases'} due today` : `${phrases.length} saved · nothing due today`}
          </T>
        </View>
        <T size={14} w="semibold" c={t.brandText}>
          Review
        </T>
      </Card>
    </Screen>
  );
}
