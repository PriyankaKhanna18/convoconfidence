import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { alignWords, soundTips, STARTER_PHRASES, WordMark } from '@/accent/analyze';
import { chat, cleanLine, transcribeTurn, useAiReady, useServerAi } from '@/ai/client';
import { findLesson } from '@/content';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { MicCheck } from '@/ui/MicCheck';
import { Btn, Card, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';
import { TopBar } from '@/ui/nav';
import { canHear, listen, speak } from '@/voice/speech';

type Result = { heard: string; marks: WordMark[]; score: number; aiTip?: string };

/**
 * Optional American accent practice. Hear a phrase at normal or slow speed, say
 * it, and see which words a speech recogniser trained on American English
 * caught. Tips explain the sounds behind any missed words.
 */
export default function Accent() {
  const t = useTheme();
  const { lesson } = useLocalSearchParams<{ lesson?: string }>();
  const { voice, phrases: saved, profile, addAccentTry, accentLog } = useApp();
  const aiOn = useAiReady();
  const list = useMemo(() => {
    const fromLesson = lesson ? findLesson(lesson)?.lesson.phrases ?? [] : [];
    const learned = saved.map((p) => p.text);
    return Array.from(new Set([...fromLesson, ...(fromLesson.length ? [] : learned.slice(-6)), ...STARTER_PHRASES])).slice(0, 12);
  }, [lesson, saved]);
  const [i, setI] = useState(0);
  const [state, setState] = useState<'idle' | 'playing' | 'listening' | 'checking'>('idle');
  const [interim, setInterim] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const stopRef = useRef<() => void>(() => {});
  const phrase = list[i];

  useEffect(() => () => stopRef.current(), []);

  const play = (slow: boolean) => {
    stopRef.current();
    setState('playing');
    stopRef.current = speak(phrase, voice, () => setState('idle'), { slow });
  };

  const record = () => {
    stopRef.current();
    setError('');
    setResult(null);
    setInterim('');
    setState('listening');
    stopRef.current = listen({
      silenceMs: 1600,
      noSpeechMs: 10000,
      onInterim: setInterim,
      onError: (c) => setError(c === 'not-allowed' ? 'Microphone access is off. Allow it in your browser settings.' : 'Could not hear that. Try again.'),
      onEnd: async (h) => {
        setState('checking');
        let heard = h.text;
        // A transcript from the server is closer to what a listener hears than the browser's guess.
        if (h.audio?.blob && useServerAi.getState().transcribe) {
          const w = await transcribeTurn(h.audio.blob);
          if (w?.text) heard = w.text;
        }
        if (!heard.trim()) {
          setState('idle');
          setError('I did not catch anything. Try again, a little louder.');
          return;
        }
        const { marks, score } = alignWords(phrase, heard);
        const res: Result = { heard, marks, score };
        setResult(res);
        setState('idle');
        addAccentTry({ at: Date.now(), phrase, heard, score });
        const missed = marks.filter((m) => !m.heard).map((m) => m.word);
        if (aiOn && missed.length) {
          chat(
            [
              {
                role: 'system',
                content:
                  'You are an American English pronunciation coach for adult immigrants. Be kind, concrete and brief. Plain text, under 35 words. Give one tip about the single sound most likely behind the difference, with how to place the mouth or tongue. Do not mention speech recognition.',
              },
              { role: 'user', content: `First language: ${profile.language || 'unknown'}. They meant to say: "${phrase}". An American listener heard: "${heard}". Words missed: ${missed.join(', ')}.` },
            ],
            { maxTokens: 90, temperature: 0.4, timeoutMs: 8000 },
          )
            .then((tip) => setResult((r) => (r && r.heard === heard ? { ...r, aiTip: cleanLine(tip) } : r)))
            .catch(() => {});
        }
      },
    });
  };

  const missed = result?.marks.filter((m) => !m.heard).map((m) => m.word) ?? [];
  const tips = soundTips(phrase, missed);
  const recent = accentLog.slice(-10);
  const avg = recent.length ? Math.round(recent.reduce((n, x) => n + x.score, 0) / recent.length) : null;

  return (
    <Screen gap={16}>
      <TopBar title="Accent practice" />
      <Eyebrow c={t.grapeText}>
        AMERICAN ACCENT · PHRASE {i + 1} OF {list.length}
      </Eyebrow>
      <H1 size={26}>"{phrase}"</H1>
      <Row>
        <Btn label="Listen" kind="outline" height={46} style={{ flex: 1 }} onPress={() => play(false)} disabled={state === 'listening'} />
        <Btn label="Listen slowly" kind="outline" height={46} style={{ flex: 1 }} onPress={() => play(true)} disabled={state === 'listening'} />
      </Row>
      {canHear() ? (
        <Btn
          label={state === 'listening' ? "I'm done" : state === 'checking' ? 'Checking...' : result ? 'Try again' : 'Say it'}
          kind={state === 'listening' ? 'mint' : 'brand'}
          disabled={state === 'checking' || state === 'playing'}
          onPress={() => (state === 'listening' ? stopRef.current() : record())}
        />
      ) : (
        <MicCheck />
      )}
      {state === 'listening' ? (
        <T size={13} c={t.ink3} center>
          {interim || 'Listening...'}
        </T>
      ) : null}
      {error ? (
        <T size={13} c={t.danger}>
          {error}
        </T>
      ) : null}
      {result ? (
        <Card style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={14} w="bold">
              What a listener heard
            </T>
            <T size={14} w="bold" c={result.score >= 90 ? t.mintText : result.score >= 60 ? t.lemonText : t.brandText}>
              {result.score}% of words clear
            </T>
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {result.marks.map((m, k) => (
              <View key={k} style={{ paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: m.heard ? t.mintTint : t.brandTint }}>
                <T size={15} w="semibold" c={m.heard ? t.mintText : t.brandText}>
                  {m.word}
                </T>
              </View>
            ))}
          </View>
          <T size={13} c={t.ink2}>
            Heard: "{result.heard}"
          </T>
          {result.aiTip ? (
            <T size={14} lh={1.5}>
              <T size={14} w="bold" c={t.grapeText}>
                Coach tip:{' '}
              </T>
              {result.aiTip}
            </T>
          ) : null}
        </Card>
      ) : null}
      {tips.length ? (
        <View style={{ gap: 8 }}>
          <T size={14} c={t.ink2}>
            {missed.length ? 'Sounds to focus on' : 'American sounds in this phrase'}
          </T>
          {tips.map((tip) => (
            <Card key={tip.id} pad={14} radius={14} style={{ gap: 4 }}>
              <T size={14} w="bold">
                {tip.title}
              </T>
              <T size={13} lh={1.5}>
                {tip.tip}
              </T>
              <T size={12} c={t.ink3}>
                Try: {tip.example}
              </T>
            </Card>
          ))}
        </View>
      ) : null}
      <Row>
        <Btn label="Previous" kind="ghost" height={44} disabled={i === 0} onPress={() => { setI(i - 1); setResult(null); }} style={{ flex: 1 }} />
        <Btn label="Next phrase" kind="outline" height={44} disabled={i === list.length - 1} onPress={() => { setI(i + 1); setResult(null); }} style={{ flex: 1 }} />
      </Row>
      <T size={12} c={t.ink3} lh={1.5}>
        How this works: a speech recogniser trained on American English listens to you. Words it catches are words most American listeners would catch too. It checks clarity, not whether you have an accent. Accents are fine!
        {avg != null ? ` Your last ${recent.length} tries averaged ${avg}% clear.` : ''}
      </T>
    </Screen>
  );
}
