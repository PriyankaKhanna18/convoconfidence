import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Field, Screen, Spacer, T } from '@/ui/kit';

export default function Login() {
  const t = useTheme();
  const router = useRouter();
  const set = useApp((s) => s.set);
  const onboarded = useApp((s) => s.onboarded);
  const consent = useApp((s) => s.consent);
  const [useEmail, setUseEmail] = useState(false);
  const [email, setEmail] = useState('');
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  const signIn = (address: string) => {
    set({ signedIn: true, email: address });
    router.replace(onboarded ? '/(tabs)' : consent ? '/about' : '/consent');
  };

  return (
    <Screen gap={16}>
      <Spacer />
      <T size={34} w="bold" lh={1.1}>
        You already know English.{'\n'}
        <T size={34} w="bold" c={t.mintText} lh={1.1}>
          Now own the conversation.
        </T>
      </T>
      <T size={16} c={t.ink2} lh={1.5} style={{ marginBottom: 24 }}>
        Practice real American conversations with an AI coach that never judges.
      </T>
      {useEmail ? (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@school.edu" autoFocus />
          <Btn label="Continue" disabled={!valid} onPress={() => signIn(email.trim())} />
          <Btn label="Back" kind="ghost" height={44} onPress={() => setUseEmail(false)} />
        </>
      ) : (
        <>
          <Btn
            label="Continue with Google"
            kind="ink"
            onPress={() => signIn('')}
            left={
              <Svg width={20} height={20} viewBox="0 0 20 20">
                <Circle cx="10" cy="10" r="8" fill="none" stroke={t.bg} strokeWidth={2.5} />
                <Path d="M10 10 h8" stroke={t.bg} strokeWidth={2.5} />
              </Svg>
            }
          />
          <Btn label="Use email instead" kind="outline" onPress={() => setUseEmail(true)} />
        </>
      )}
      <T size={12} c={t.ink3} center style={{ marginTop: 8 }}>
        By continuing you agree to the Terms and Privacy Policy.
      </T>
      <T size={12} c={t.ink3} center>
        Pilot build: your account lives on this device until cloud sign-in is connected.
      </T>
    </Screen>
  );
}
