import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import Svg, { Path } from 'react-native-svg';
import { authConfigured, continueAsGuest, sendEmailCode, signInWithGoogle, verifyEmailCode } from '@/auth/session';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Field, Screen, Spacer, T } from '@/ui/kit';
import { TopBar } from '@/ui/nav';

function GoogleG() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}

export default function Login() {
  const t = useTheme();
  const router = useRouter();
  const { upgrade } = useLocalSearchParams<{ upgrade?: string }>();
  const onboarded = useApp((s) => s.onboarded);
  const consent = useApp((s) => s.consent);
  const [step, setStep] = useState<'choose' | 'email' | 'code'>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  const ready = authConfigured();

  const next = () => {
    const s = useApp.getState();
    router.replace(s.onboarded ? '/(tabs)' : s.consent ? '/about' : '/consent');
  };

  const run = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      after?.();
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gap={16}>
      {upgrade ? <TopBar /> : null}
      <Spacer />
      <T size={34} w="bold" lh={1.1}>
        {upgrade ? 'Save your progress' : 'You already know English.'}
        {upgrade ? null : '\n'}
        {upgrade ? null : (
          <T size={34} w="bold" c={t.mintText} lh={1.1}>
            Now own the conversation.
          </T>
        )}
      </T>
      <T size={16} c={t.ink2} lh={1.5} style={{ marginBottom: 16 }}>
        {upgrade ? 'Create an account to keep your progress safe and use it on any device. Everything you did as a guest comes with you.' : 'Practice real American conversations with an AI coach that never judges.'}
      </T>

      {step === 'choose' ? (
        <>
          {ready ? (
            <>
              <Btn label="Continue with Google" kind="ink" disabled={busy} onPress={() => run(signInWithGoogle)} left={<GoogleG />} />
              <Btn label="Continue with email" kind="outline" disabled={busy} onPress={() => setStep('email')} />
            </>
          ) : null}
          {!upgrade ? (
            <Btn
              label={ready ? 'Try it first as a guest' : 'Get started'}
              kind={ready ? 'ghost' : 'brand'}
              height={ready ? 44 : 54}
              onPress={() => {
                continueAsGuest();
                router.replace(onboarded ? '/(tabs)' : consent ? '/about' : '/consent');
              }}
            />
          ) : null}
          {!ready ? (
            <T size={12} c={t.ink3} center>
              Accounts are not switched on for this build yet, so your progress is saved on this device.
            </T>
          ) : null}
        </>
      ) : step === 'email' ? (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@school.edu" autoFocus />
          <Btn label={busy ? 'Sending...' : 'Send me a code'} disabled={!valid || busy} onPress={() => run(() => sendEmailCode(email.trim()), () => setStep('code'))} />
          <Btn label="Back" kind="ghost" height={44} onPress={() => setStep('choose')} />
        </>
      ) : (
        <>
          <T size={14} c={t.ink2} lh={1.5}>
            We sent a 6-digit code to {email.trim()}. It may take a minute, and it can land in spam.
          </T>
          <Field label="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" autoComplete="one-time-code" placeholder="123456" autoFocus />
          <Btn label={busy ? 'Checking...' : 'Sign in'} disabled={code.length < 6 || busy} onPress={() => run(() => verifyEmailCode(email.trim(), code), next)} />
          <Btn label="Send a new code" kind="ghost" height={44} disabled={busy} onPress={() => run(() => sendEmailCode(email.trim()))} />
        </>
      )}
      {error ? (
        <T size={13} c={t.danger} center>
          {error}
        </T>
      ) : null}
      <T size={12} c={t.ink3} center style={{ marginTop: 8 }}>
        By continuing you agree to the Terms and Privacy Policy.
      </T>
    </Screen>
  );
}
