import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, ChatBubble, H1, Row, Screen, T } from '@/ui/kit';

const KIND = { diagnostic: 'Check-in', lesson: 'Lesson', boss: 'Boss battle', free: 'Coach chat' };

export default function History() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const sessions = useApp((s) => s.sessions);
  const [open, setOpen] = useState<string | undefined>(id);
  const list = [...sessions].reverse();

  return (
    <Screen gap={12} top={16}>
      <Btn label="Back" kind="ghost" height={44} onPress={() => router.back()} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      <H1>Session history</H1>
      {list.length === 0 ? <T c={t.ink2}>Your conversations will appear here with their transcripts.</T> : null}
      {list.map((s) => {
        const isOpen = open === s.id;
        return (
          <Card key={s.id} radius={16} border={isOpen ? t.sky : t.line}>
            <Card
              onPress={() => setOpen(isOpen ? undefined : s.id)}
              pad={0}
              borderWidth={0}
              radius={0}
              style={{ backgroundColor: 'transparent', boxShadow: 'none', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
              label={`${s.title}, ${isOpen ? 'hide' : 'show'} transcript`}>
              <View style={{ flex: 1 }}>
                <T w="semibold">{s.title}</T>
                <T size={12} c={t.ink3}>
                  {KIND[s.kind]} · {new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {s.kpis.words} words
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T size={18} w="bold" c={t.mintText}>
                  {s.ci ?? '–'}
                </T>
                <T size={11} c={t.ink3}>
                  Index
                </T>
              </View>
            </Card>
            {isOpen ? (
              <View style={{ gap: 8, marginTop: 12 }}>
                <Row wrap gap={6}>
                  {[
                    s.kpis.latencyS != null ? `Reply ${s.kpis.latencyS.toFixed(1)} s` : null,
                    `Fillers ${s.kpis.fillersPer100}/100`,
                    s.kpis.askBackRate != null ? `Asked back ${Math.round(s.kpis.askBackRate * 100)}%` : null,
                    s.kpis.speechRateWpm != null ? `${s.kpis.speechRateWpm} wpm` : null,
                  ]
                    .filter(Boolean)
                    .map((x) => (
                      <View key={x} style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 99, backgroundColor: t.surface2 }}>
                        <T size={12} w="semibold" c={t.ink2}>
                          {x}
                        </T>
                      </View>
                    ))}
                </Row>
                {s.turns.map((turn, i) => (
                  <React.Fragment key={i}>
                    <ChatBubble who="coach" text={turn.coach} />
                    <ChatBubble who="user" text={turn.user} />
                  </React.Fragment>
                ))}
                {s.turns.some((x) => x.typed) ? (
                  <T size={12} c={t.ink3}>
                    Some replies were typed, so pace and pauses were not measured for them.
                  </T>
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
