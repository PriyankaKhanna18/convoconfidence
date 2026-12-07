import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { Noise } from '@/content';
import { useServerAi } from '@/ai/client';
import { deleteAccount, signOut } from '@/auth/session';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Eyebrow, H1, Screen, T } from '@/ui/kit';

const THEMES = ['Light', 'Dark', 'System'] as const;
const NOISES: Noise[] = ['off', 'low', 'medium', 'high'];
const REMINDERS = ['Off', '8:00 AM', '12:30 PM', '7:30 PM', '9:00 PM'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const cycle = <X,>(list: readonly X[], current: X) => list[(list.indexOf(current) + 1) % list.length];

export default function Settings() {
  const t = useTheme();
  const router = useRouter();
  const s = useApp();
  const serverAi = useServerAi((x) => x.ready);
  const transcribe = useServerAi((x) => x.transcribe);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState('');

  const download = () => {
    const { profile, voice, mode, noise, avatar, theme, placement, xp, done, missions, days, freezes, sessions, phrases, badges, email } = s;
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), email, profile, voice, mode, noise, avatar, theme, placement, xp, done, missions, days, freezes, badges, phrases, sessions }, null, 2);
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'convoconfidence-my-data.json';
      a.click();
      URL.revokeObjectURL(url);
      setNote('Your data was saved as convoconfidence-my-data.json');
    } else {
      setNote('Download is available in the web app.');
    }
  };

  const Item = ({ label, value, onPress, color }: { label: string; value?: string; onPress: () => void; color?: string }) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 16, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, opacity: pressed ? 0.8 : 1 })}>
      <T c={color ?? t.ink}>{label}</T>
      {value ? (
        <T size={14} c={t.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </T>
      ) : null}
    </Pressable>
  );

  return (
    <Screen gap={10} top={24}>
      <H1>Settings</H1>

      <View style={{ marginTop: 8 }}>
        <Eyebrow>APPEARANCE</Eyebrow>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, padding: 4, borderRadius: 14, backgroundColor: t.surface2 }} accessibilityRole="radiogroup">
        {THEMES.map((label) => {
          const on = s.theme === label;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => s.set({ theme: label })}
              style={[{ flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, on ? { backgroundColor: t.surface, borderWidth: 1, borderColor: t.line } : null]}>
              <T size={14} w={on ? 'bold' : 'semibold'} c={on ? t.ink : t.ink2}>
                {label === 'System' ? 'Match iPhone' : label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 10 }}>
        <Eyebrow>COACH</Eyebrow>
      </View>
      <Item label="AI coach" value={serverAi ? (transcribe ? 'Live · full speech analysis' : 'Live') : 'Offline · guided script'} onPress={() => {}} />
      <Item label="Coach voice" value={s.voice} onPress={() => router.push('/voice?edit=1')} />
      <Item label="Hold-to-talk by default" value={s.mode === 'Push-to-talk' ? 'On' : 'Off (hands-free)'} onPress={() => s.set({ mode: s.mode === 'Hands-free' ? 'Push-to-talk' : 'Hands-free' })} />
      <Item label="American accent practice" value={s.accentPractice ? 'On' : 'Off'} onPress={() => s.set({ accentPractice: !s.accentPractice })} />
      <Item label="Background noise" value={cap(s.noise)} onPress={() => s.set({ noise: cycle(NOISES, s.noise) })} />

      <View style={{ marginTop: 10 }}>
        <Eyebrow>ME</Eyebrow>
      </View>
      <Item label="Profile" value={`${s.profile.name} · ${s.profile.role}`} onPress={() => router.push('/about?edit=1')} />
      <Item label="Daily reminder" value={s.reminder} onPress={() => s.set({ reminder: cycle(REMINDERS, s.reminder) })} />
      <Item label="Retake the check-in" value="Quick chat" onPress={() => router.push('/diagnostic')} />
      <Item label="Session history" onPress={() => router.push('/history')} />

      <View style={{ marginTop: 10 }}>
        <Eyebrow>PRIVACY</Eyebrow>
      </View>
      <Item label="Download my data" onPress={download} />
      <Item
        label={confirm ? 'Tap again to delete everything' : s.guest ? 'Delete my data' : 'Delete my account and data'}
        value={confirm ? 'This cannot be undone' : undefined}
        color={t.danger}
        onPress={() => {
          if (!confirm) return setConfirm(true);
          deleteAccount().finally(() => router.replace('/'));
        }}
      />
      {confirm ? <Item label="Keep my data" onPress={() => setConfirm(false)} /> : null}
      <Item label="Account" value={s.guest ? 'Guest on this device' : s.email || 'Signed in'} onPress={() => (s.guest ? router.push('/login?upgrade=1') : undefined)} />
      <Item
        label={s.guest ? 'Leave guest mode' : 'Sign out'}
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
      />
      {note ? (
        <T size={13} c={t.ink2} style={{ marginTop: 4 }}>
          {note}
        </T>
      ) : null}
      <T size={12} c={t.ink3} style={{ marginTop: 8 }} lh={1.5}>
        {s.guest ? 'As a guest, everything is stored on this device only.' : 'Your progress is saved to your account so it follows you to any device.'} To write the coach's replies, the text of your conversations is sent to our AI provider; when full speech analysis is on, the audio of your replies is sent too, to count pauses and filler words. Neither is used to train models by us. Reminders are saved here and will start working once notifications are connected.
      </T>
    </Screen>
  );
}
