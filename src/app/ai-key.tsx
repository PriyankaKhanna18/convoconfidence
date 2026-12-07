import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { COHERE_MODEL, testKey, useServerAi } from '@/ai/cohere';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, Eyebrow, Field, H1, Screen, T } from '@/ui/kit';

/** Asks the user for their own Cohere API key. It is checked, then kept on this device only. */
export default function AiKey() {
  const t = useTheme();
  const router = useRouter();
  const { cohereKey, set } = useApp();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const serverAi = useServerAi((s) => s.ready);
  const connected = !!cohereKey;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const save = async () => {
    const k = key.trim();
    if (!k || busy) return;
    setBusy(true);
    setError('');
    try {
      await testKey(k);
      set({ cohereKey: k });
      setKey('');
      back();
    } catch (e: any) {
      setError(e?.message ?? 'That key did not work.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gap={16} top={24}>
      <Eyebrow c={t.skyText}>AI COACH</Eyebrow>
      <H1>{connected || serverAi ? 'Cohere is connected' : 'Enter your Cohere API key'}</H1>
      <T size={15} c={t.ink2} lh={1.5}>
        With a key, your coach listens to what you actually say and answers it, and writes your feedback after each role-play. Without one, the coach follows a fixed script.
      </T>

      {!connected && serverAi ? (
        <Card border={t.mint}>
          <T size={14} w="bold" c={t.mintText}>
            Connected through the .env file
          </T>
          <T size={14} c={t.ink2} style={{ marginTop: 4 }}>
            The key stays on the computer running the app · model {COHERE_MODEL}. You only need to enter a key here to use a different one in this browser.
          </T>
        </Card>
      ) : null}

      {connected ? (
        <Card border={t.mint}>
          <T size={14} w="bold" c={t.mintText}>
            Connected
          </T>
          <T size={14} c={t.ink2} style={{ marginTop: 4 }}>
            Key ending in {cohereKey.slice(-4)} · model {COHERE_MODEL}
          </T>
        </Card>
      ) : null}

      <View style={{ height: 78 }}>
      <Field
        label={connected ? 'Replace with a different key' : 'Cohere API key'}
        value={key}
        onChangeText={(v) => {
          setKey(v);
          setError('');
        }}
        placeholder="Paste your key here"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        onSubmitEditing={save}
      />
      </View>
      {error ? (
        <T size={13} c={t.danger}>
          {error}
        </T>
      ) : null}
      <Btn label={busy ? 'Checking the key...' : 'Check and save key'} onPress={save} disabled={!key.trim() || busy} />

      <Card>
        <T size={13} c={t.ink2} lh={1.5}>
          Get a key at dashboard.cohere.com/api-keys. A trial key is free and enough for testing.
        </T>
        <T size={13} c={t.ink2} lh={1.5} style={{ marginTop: 8 }}>
          The key is saved in this browser only. It is not in the app's code and is left out of "Download my data".
        </T>
        <T size={13} c={t.ink2} lh={1.5} style={{ marginTop: 8 }}>
          When the AI coach is on, the text of what you say in role-plays and chats is sent to Cohere to write the reply. Your scores are still worked out on this device.
        </T>
      </Card>

      <View style={{ gap: 8 }}>
        {connected ? <Btn label="Remove key and use the scripted coach" kind="outline" onPress={() => set({ cohereKey: '' })} /> : null}
        <Btn label={connected || serverAi ? 'Done' : 'Not now'} kind="ghost" onPress={back} />
      </View>
    </Screen>
  );
}
