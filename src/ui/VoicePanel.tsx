import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { accent, font } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import type { Convo } from '@/voice/useConversation';
import { CoachAvatar, STATE_ACCENT } from './CoachAvatar';
import { T } from './kit';

/** Short name for who is talking, e.g. "Barista" from "a barista at a busy campus café". */
export function speakerName(speaker: string): string {
  if (/coach/i.test(speaker)) return 'Coach';
  const s = speaker.replace(/^(a|an|the|your)\s+/i, '').split(/\s+(at|in|before|who|doing|holding|,)\b/i)[0];
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * The coach's avatar, what is happening, and the talk controls: hands-free by
 * default, an "I'm done" button, a hold-to-talk switch, and typing as a fallback.
 */
export function VoicePanel({ convo, size = 168, idleLabel = 'Tap to start', compact }: { convo: Convo; size?: number; idleLabel?: string; compact?: boolean }) {
  const t = useTheme();
  const [typing, setTyping] = useState(!convo.canListen);
  const [text, setText] = useState('');
  const ptt = convo.ptt;
  const a = accent(t, STATE_ACCENT[convo.state]);
  const talker = convo.started ? convo.talker : convo.segment?.speaker ?? 'your coach';
  const who = speakerName(talker);
  const lastLine = [...convo.bubbles].reverse().find((b) => b.who === 'coach')?.text ?? '';

  const label = !convo.started
    ? idleLabel
    : convo.finished
      ? 'Wrapping up...'
      : convo.state === 'listening'
        ? ptt
          ? 'Listening. Release when you are done'
          : convo.heardSpeech
            ? 'Listening...'
            : 'Your turn. Go ahead'
        : convo.state === 'thinking'
          ? `${who} is thinking...`
          : convo.state === 'speaking'
            ? `${who} is speaking`
            : ptt
              ? 'Hold to talk'
              : 'Tap to talk';

  const sub =
    convo.started && !convo.finished
      ? convo.state === 'listening'
        ? convo.interim || (ptt ? '' : 'I will reply when you pause')
        : convo.state === 'speaking'
          ? `${ptt ? 'Hold' : 'Tap'} to interrupt`
          : ''
      : '';

  const send = () => {
    if (!text.trim()) return;
    convo.submitTyped(text);
    setText('');
  };

  const holdMode = ptt && convo.started;

  return (
    <View style={{ alignItems: 'center', gap: compact ? 8 : 12 }}>
      {convo.started ? (
        <View style={{ paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface2 }}>
          <T size={12} w="bold" c={t.ink2}>
            {who === 'Coach' ? 'YOUR COACH' : `COACH AS: ${who.toUpperCase()}`}
          </T>
        </View>
      ) : null}
      <CoachAvatar
        state={convo.state}
        speaking={convo.speaking}
        size={size}
        speaker={talker}
        line={lastLine}
        onPress={holdMode ? undefined : convo.tap}
        onPressIn={holdMode ? convo.pressIn : undefined}
        onPressOut={holdMode ? convo.pressOut : undefined}
      />
      <T size={16} w="semibold" c={a.text as string} center>
        {label}
      </T>
      {sub ? (
        <T size={13} c={t.ink3} center numberOfLines={2}>
          {sub}
        </T>
      ) : null}
      {convo.error ? (
        <T size={13} c={t.danger} center>
          {convo.error}
        </T>
      ) : null}
      {convo.started && !convo.finished ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {convo.state === 'listening' && !ptt && convo.heardSpeech ? <SmallBtn label="I'm done" strong onPress={convo.doneTalking} /> : null}
          <SmallBtn label={ptt ? 'Hold-to-talk: on' : 'Hold-to-talk: off'} onPress={() => convo.setPtt(!ptt)} />
          {!typing ? <SmallBtn label="Type instead" onPress={() => setTyping(true)} /> : null}
        </View>
      ) : null}
      {convo.started && !convo.finished && (typing || convo.error) ? (
        <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
          <TextInput
            accessibilityLabel="Type your reply"
            value={text}
            onChangeText={setText}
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
      ) : null}
    </View>
  );
}

function SmallBtn({ label, onPress, strong }: { label: string; onPress: () => void; strong?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 999,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: strong ? t.mint : t.lineStrong,
        backgroundColor: strong ? t.mint : t.surface,
        opacity: pressed ? 0.8 : 1,
      })}>
      <T size={13} w="semibold" c={strong ? t.onFill : t.ink2}>
        {label}
      </T>
    </Pressable>
  );
}
