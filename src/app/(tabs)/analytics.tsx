import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { computeKpis, Kpis } from '@/kpi/compute';
import { GROUPS } from '@/kpi/insights';
import { useApp } from '@/store/useApp';
import { accent, font } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Bar, Card, H1, Row, Screen, T } from '@/ui/kit';

const W = 310;
const H = 120;

export default function Analytics() {
  const t = useTheme();
  const router = useRouter();
  const { sessions, baselineId } = useApp();
  const base = sessions.find((s) => s.id === baselineId);
  const scored = sessions.filter((s) => s.ci != null);
  const points = scored.slice(-8);
  const latest = scored[scored.length - 1];
  const first = scored[0];
  const delta = latest && first && latest !== first ? (latest.ci as number) - (first.ci as number) : 0;

  // "Now" pools the turns of the three most recent sessions, so one odd chat does not swing it.
  const recent = sessions.slice(-3);
  const now: Kpis | null = recent.length ? computeKpis(recent.flatMap((s) => s.turns)) : null;
  const was = base?.kpis ?? null;
  const felts = sessions.filter((s) => s.felt != null);
  const feltNow = felts.length ? (felts[felts.length - 1].felt as number) : null;

  const y = (ci: number) => 100 - (ci / 100) * 86;
  const x = (i: number) => (points.length === 1 ? W / 2 : 20 + (i * (W - 40)) / (points.length - 1));

  const fmt = (v: number | null | undefined, unit = '', digits = 1) => (v == null ? '–' : `${Number(v.toFixed(digits))}${unit}`);
  const rows: { label: string; now: string; was: string; goal: string; color: string; note?: string }[] = [
    { label: 'Time to reply', now: fmt(now?.latencyS, ' s'), was: fmt(was?.latencyS, ' s'), goal: 'under 1.0 s', color: t.brandText, note: 'Measured from your microphone: coach stops talking → you start. Typed replies are left out' },
    { label: 'Filler words per 100', now: fmt(now?.fillersPer100), was: fmt(was?.fillersPer100), goal: 'under 4', color: t.mintText, note: 'Counted from a transcript that keeps "um" and "uh". Shows – if it could not be measured' },
    { label: 'Pauses per 100 words', now: fmt(now?.pausesPer100), was: fmt(was?.pausesPer100), goal: 'under 6', color: t.grapeText, note: 'Silences of 0.25 s or more inside your turn, measured from the audio' },
    { label: 'Restarts per 100 words', now: fmt(now?.repairsPer100), was: fmt(was?.repairsPer100), goal: 'under 5', color: t.mintText },
    { label: 'Asked the question back', now: now?.askBackRate == null ? '–' : `${Math.round(now.askBackRate * 100)}%`, was: was?.askBackRate == null ? '–' : `${Math.round(was.askBackRate * 100)}%`, goal: 'over 50%', color: t.skyText },
    { label: 'Words per turn', now: fmt(now?.wordsPerTurn, '', 0), was: fmt(was?.wordsPerTurn, '', 0), goal: '8 to 40', color: t.lemonText },
    { label: 'Felt confidence', now: feltNow == null ? '–' : `${fmt(feltNow)} of 5`, was: base?.felt == null ? '–' : `${fmt(base.felt)} of 5`, goal: 'rising', color: t.ink },
    { label: 'Speech rate', now: fmt(now?.speechRateWpm, ' wpm', 0), was: fmt(was?.speechRateWpm, ' wpm', 0), goal: '110 to 170 wpm', color: t.ink, note: 'Shown for interest. Not part of the index' },
    { label: 'Vocabulary variety', now: fmt(now?.mattr, '', 2), was: fmt(was?.mattr, '', 2), goal: 'grows each week', color: t.ink, note: 'Shown for interest. Not part of the index' },
  ];

  return (
    <Screen gap={16} top={24}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <H1>Analytics</H1>
        <T size={12} c={t.ink3}>
          {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
        </T>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T size={14} c={t.ink2}>
            Confidence Index
          </T>
          <T size={24} w="bold" c={t.mintText}>
            {latest?.ci ?? '–'}{' '}
            <T size={13} w="medium" c={t.ink2}>
              {delta === 0 ? 'your starting point' : `${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)} since your check-in`}
            </T>
          </T>
        </Row>
        <View accessibilityRole="image" accessibilityLabel={`Confidence Index over your last ${points.length} sessions: ${points.map((p) => p.ci).join(', ')}. Target 70.`} style={{ alignItems: 'center', marginTop: 8 }}>
          <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
            <Line x1={10} y1={100} x2={W - 10} y2={100} stroke={t.lineStrong} />
            <Line x1={10} y1={y(70)} x2={W - 10} y2={y(70)} stroke={t.lineStrong} strokeDasharray="4 4" />
            <SvgText x={W - 10} y={y(70) - 6} textAnchor="end" fontSize={10} fontFamily={font.regular} fill={t.ink3}>
              target 70
            </SvgText>
            {points.length > 1 ? <Polyline points={points.map((p, i) => `${x(i)},${y(p.ci as number)}`).join(' ')} fill="none" strokeWidth={3} stroke={t.mintText} /> : null}
            {points.map((p, i) => (
              <Circle key={p.id} cx={x(i)} cy={y(p.ci as number)} r={i === points.length - 1 ? 5 : 4} fill={t.mintText} />
            ))}
            {points.map((p, i) =>
              points.length <= 5 || i === 0 || i === points.length - 1 ? (
                <SvgText key={`l${p.id}`} x={x(i)} y={116} fontSize={10} fontFamily={font.regular} textAnchor="middle" fill={t.ink3}>
                  {new Date(p.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </SvgText>
              ) : null,
            )}
          </Svg>
        </View>
      </Card>

      {latest ? (
        <Card style={{ gap: 10 }}>
          <T size={14} w="semibold">
            What makes up your index
          </T>
          {GROUPS.map((g) => (
            <View key={g.key}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 5 }}>
                <T size={13}>{g.label}</T>
                <T size={13} c={t.ink2}>
                  {latest.groups[g.key] ?? 'Not measured'}
                </T>
              </Row>
              <Bar value={latest.groups[g.key] ?? 0} color={accent(t, g.color).fill as string} height={8} />
            </View>
          ))}
        </Card>
      ) : null}

      <T size={16} w="semibold">
        Your KPIs, first check-in to now
      </T>
      {rows.map((k) => (
        <Card key={k.label} radius={16} style={{ paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T size={14} w="semibold">
              {k.label}
            </T>
            <T size={12} c={t.ink3} style={{ marginTop: 2 }}>
              Goal {k.goal}
              {k.note ? ` · ${k.note}` : ''}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T size={15} w="bold" c={k.color}>
              {k.now}
            </T>
            <T size={12} c={t.ink3}>
              was {k.was}
            </T>
          </View>
        </Card>
      ))}

      <Card onPress={() => router.push('/history')} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <T w="semibold">Session history</T>
          <T size={13} c={t.ink2}>
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'} with transcripts
          </T>
        </View>
        <T size={14} w="semibold" c={t.brandText}>
          View
        </T>
      </Card>
    </Screen>
  );
}
