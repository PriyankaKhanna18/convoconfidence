import { Redirect, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { LEVELS } from '@/content';
import { focusAreas, GROUPS, pathAdvice, strengths } from '@/kpi/insights';
import { useApp } from '@/store/useApp';
import { accent } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Bar, Btn, Card, Eyebrow, Row, Screen, T } from '@/ui/kit';

export default function Results() {
  const t = useTheme();
  const router = useRouter();
  const { sessions, baselineId, placement, set } = useApp();
  const base = sessions.find((s) => s.id === baselineId);
  if (!base) return <Redirect href="/diagnostic" />;
  const level = LEVELS[placement - 1];

  return (
    <Screen>
      <Eyebrow>YOUR CHECK-IN RESULTS</Eyebrow>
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
          You typed your replies, so pace and pauses could not be measured. Retake the check-in by voice any time from Settings.
        </T>
      ) : null}
      <Btn
        label="Start my path"
        onPress={() => {
          set({ onboarded: true });
          router.replace('/(tabs)');
        }}
      />
    </Screen>
  );
}
