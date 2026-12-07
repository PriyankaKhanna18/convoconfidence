import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { supabase, onSignedIn } from '@/auth/session';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, T } from '@/ui/kit';

/** Where Google sign-in returns. Finishes the sign-in and moves on. */
export default function AuthCallback() {
  const t = useTheme();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sb = supabase();
    if (!sb) return setFailed(true);
    let done = false;
    const go = async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session || done) return false;
      done = true;
      await onSignedIn(data.session);
      const s = useApp.getState();
      router.replace(s.onboarded ? '/(tabs)' : s.consent ? '/about' : '/consent');
      return true;
    };
    go().then((ok) => {
      if (ok) return;
      const { data: sub } = sb.auth.onAuthStateChange(() => go());
      setTimeout(() => !done && setFailed(true), 8000);
      return () => sub.subscription.unsubscribe();
    });
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: t.bg }}>
      <T size={16} c={t.ink2} center>
        {failed ? 'Sign-in did not finish. Please try again.' : 'Signing you in...'}
      </T>
      {failed ? <Btn label="Back to sign-in" onPress={() => router.replace('/login')} /> : null}
    </View>
  );
}
