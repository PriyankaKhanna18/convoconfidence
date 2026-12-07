import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { accent, font } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import type { useConversation } from '@/voice/useConversation';
import { T } from './kit';
import { Orb, ORB_ACCENT } from './Orb';

type Convo = ReturnType<typeof useConversation>;

/** The orb, its status line, and a typed-reply fallback for places where you cannot talk. */
export function VoicePanel({ convo, size = 168, idleLabel = 'Tap to start', compact }: { convo: Convo; size?: number; idleLabel?: string; compact?: boolean }) {
  const t = useTheme();
  const [typing, setTyping] = useState(!convo.canListen);
  const [text, setText] = useState('');
  const firstKey = useRef(0);
  const ptt = convo.mode === 'Push-to-talk';
  const a = accent(t, ORB_ACCENT[convo.state]);

  const label = !convo.started
    ? idleLabel
    : convo.finished
      ? 'All done'
      : convo.state === 'listening'
        ? 'Listening...'
        : convo.state === 'thinking'
          ? 'Thinking...'
          : convo.state === 'speaking'
            ? `Coach is speaking. ${ptt ? 'Hold' : 'Tap'} to interrupt`
            : ptt
              ? 'Hold the orb to talk'
              : 'Tap to talk';

  const hint = !convo.started
    ? ptt
      ? 'Push-to-talk is on'
      : 'Hands-free is on'
    : convo.state === 'listening'
      ? convo.interim || (ptt ? 'Release when you are done' : 'I will reply when you pause')
      : '';

  const send = () => {
    if (!text.trim()) return;
    convo.submitTyped(text, firstKey.current || Date.now());
    setText('');
    firstKey.current = 0;
  };

  return (
    <View style={{ alignItems: 'center', gap: compact ? 10 : 14 }}>
      <Orb
        state={convo.state}
        size={size}
        onPress={ptt && convo.started ? undefined : convo.tapOrb}
        onPressIn={ptt && convo.started ? convo.pressIn : undefined}
        onPressOut={ptt && convo.started ? convo.pressOut : undefined}
      />
      <T size={16} w="semibold" c={a.text as string} center>
        {label}
      </T>
      {hint ? (
        <T size={13} c={t.ink3} center numberOfLines={2}>
          {hint}
        </T>
      ) : null}
      {convo.error ? (
        <T size={13} c={t.danger} center>
          {convo.error}
        </T>
      ) : null}
      {convo.started && !convo.finished ? (
        typing || convo.error ? (
          <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
            <TextInput
              accessibilityLabel="Type your reply"
              value={text}
              onChangeText={(v) => {
                if (!firstKey.current) firstKey.current = Date.now();
                setText(v);
              }}
              onSubmitEditing={send}
              placeholder={convo.canListen ? 'Type your reply' : 'Voice is not supported here. Type your reply'}
              placeholderTextColor={t.ink3}
              returnKeyType="send"
              style={{ flex: 1, height: 46, borderRadius: 14, borderWidth: 1, borderColor: t.lineStrong, backgroundColor: t.surface, color: t.ink, paddingHorizontal: 14, fontSize: 15, fontFamily: font.regular }}
            />
            <Pressable accessibilityRole="button" onPress={send} style={{ height: 46, paddingHorizontal: 16, borderRadius: 14, backgroundColor: t.ink, justifyContent: 'center' }}>
              <T size={14} w="bold" c={t.bg}>
                Send
              </T>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setTyping(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
            <T size={13} w="semibold" c={t.ink2}>
              Can't talk right now? Type instead
            </T>
          </Pressable>
        )
      ) : null}
    </View>
  );
}
