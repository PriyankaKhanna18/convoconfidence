import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Profile, useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Chip, Eyebrow, Field, H1, Row, Screen, T } from '@/ui/kit';

const AGES = ['18–24', '25–34', '35–44', '45+'];
const ROLES: Profile['role'][] = ['Student', 'Working professional'];
const YEARS = ['Under 1', '1–2', '3–5', '5+'];
const HARD = ['Ordering and small talk', 'Class discussion', 'Group conversations', 'Phone calls', 'Interviews and meetings'];

export default function About() {
  const t = useTheme();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const p = useApp((s) => s.profile);
  const setProfile = useApp((s) => s.setProfile);
  const toggle = (label: string) => setProfile({ hard: p.hard.includes(label) ? p.hard.filter((h) => h !== label) : [...p.hard, label] });

  const Group = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <View style={{ gap: 8 }}>
      <T size={14} c={t.ink2}>
        {label}
      </T>
      <Row wrap>{children}</Row>
    </View>
  );

  return (
    <Screen gap={20}>
      <Eyebrow>{edit ? 'PROFILE' : 'STEP 1 OF 3 · ABOUT YOU'}</Eyebrow>
      <H1>{edit ? 'About you' : "Let's tailor your path"}</H1>
      <View>
        <Field label="First name" value={p.name} onChangeText={(name) => setProfile({ name })} placeholder="What should your coach call you?" />
      </View>
      <Group label="Age range">
        {AGES.map((a) => (
          <Chip key={a} label={a} on={p.age === a} onPress={() => setProfile({ age: a })} />
        ))}
      </Group>
      <Group label="I am a">
        {ROLES.map((r) => (
          <Chip key={r} label={r} on={p.role === r} onPress={() => setProfile({ role: r })} />
        ))}
      </Group>
      <View>
        <Field label="Field of study or work" value={p.field} onChangeText={(field) => setProfile({ field })} placeholder="Information Systems" />
      </View>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Field label="First language" value={p.language} onChangeText={(language) => setProfile({ language })} placeholder="Hindi" />
        <Field label="Home country" value={p.country} onChangeText={(country) => setProfile({ country })} placeholder="India" />
      </Row>
      <Group label="Years in the US">
        {YEARS.map((y) => (
          <Chip key={y} label={y} on={p.years === y} onPress={() => setProfile({ years: y })} />
        ))}
      </Group>
      <Group label="What feels hardest? Pick any">
        {HARD.map((h) => (
          <Chip key={h} label={h} on={p.hard.includes(h)} onPress={() => toggle(h)} />
        ))}
      </Group>
      <Btn label={edit ? 'Save' : 'Continue'} disabled={!p.name.trim()} onPress={() => (edit ? router.back() : router.push('/voice'))} style={{ marginTop: 8 }} />
    </Screen>
  );
}
