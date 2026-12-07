import { useCallback, useEffect, useRef, useState } from 'react';
import { aiSource, coachLine, Scene } from '@/ai/cohere';
import type { Noise } from '@/content';
import type { Turn } from '@/kpi/compute';
import { useApp } from '@/store/useApp';
import { listen, quieter, speak, startNoise, stopNoise, sttSupported } from './speech';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';
export type Bubble = { who: 'coach' | 'user'; text: string };

type Options = {
  /** What the coach (or the character it plays) says, in order. The user answers each line. */
  lines: string[];
  askBack?: boolean[];
  noise?: Noise;
  /** When set and a Cohere key is saved, the coach's replies are written live instead of read from the script. */
  ai?: Scene;
  onDone: (turns: Turn[]) => void;
};

/**
 * Runs one voice conversation: the coach speaks a line, the user answers, and
 * every user turn is timed so the KPIs can be computed afterwards.
 */
export function useConversation({ lines, askBack, noise = 'off', ai, onDone }: Options) {
  const mode = useApp((s) => s.mode);
  const voice = useApp((s) => s.voice);
  const maxNoise = useApp((s) => s.noise);

  const [state, setState] = useState<OrbState>('idle');
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [interim, setInterim] = useState('');
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState('');

  const r = useRef({ idx: 0, turns: [] as Turn[], coachEndAt: 0, cancelSpeak: () => {}, stopListen: () => {}, alive: true, state: 'idle' as OrbState, finished: false, spoken: [] as string[] });
  const live = useRef({ lines, askBack, onDone, mode, voice, ai });
  live.current = { lines, askBack, onDone, mode, voice, ai };

  const go = (next: OrbState) => {
    r.current.state = next;
    setState(next);
  };

  const beginListening = useCallback(() => {
    if (!sttSupported() || r.current.finished) return;
    setInterim('');
    setError('');
    go('listening');
    r.current.stopListen = listen({
      silenceMs: live.current.mode === 'Hands-free' ? 1900 : 0,
      onInterim: (t) => r.current.alive && setInterim(t),
      onError: (code) => {
        if (!r.current.alive) return;
        setError(code === 'not-allowed' || code === 'service-not-allowed' ? 'Microphone access is off. Allow it in your browser, or type your reply below.' : 'I could not hear that. Tap the orb to try again, or type your reply.');
      },
      onEnd: (heard) => {
        if (!r.current.alive) return;
        setInterim('');
        if (!heard.text) return go('idle');
        record({
          user: heard.text,
          latencyMs: heard.firstWordAt == null || !r.current.coachEndAt ? null : Math.max(0, heard.firstWordAt - r.current.coachEndAt),
          durationMs: heard.durationMs,
          pausesMs: heard.pausesMs,
        });
      },
    });
  }, []);

  const say = useCallback(
    (i: number, override?: string) => {
      const text = override || live.current.lines[i];
      r.current.spoken[i] = text;
      setBubbles((b) => [...b, { who: 'coach', text }]);
      go('speaking');
      r.current.cancelSpeak = speak(text, live.current.voice, () => {
        if (!r.current.alive) return;
        r.current.coachEndAt = Date.now();
        if (live.current.mode === 'Hands-free' && sttSupported()) beginListening();
        else go('idle');
      });
    },
    [beginListening],
  );

  const record = (t: Pick<Turn, 'user' | 'latencyMs' | 'durationMs' | 'pausesMs' | 'typed'>) => {
    const i = r.current.idx;
    r.current.turns.push({ coach: r.current.spoken[i] ?? live.current.lines[i], askBackNatural: live.current.askBack ? live.current.askBack[i] !== false : true, ...t });
    setBubbles((b) => [...b, { who: 'user', text: t.user }]);
    r.current.idx = i + 1;
    go('thinking');
    const next = r.current.idx;
    const more = next < live.current.lines.length;
    const pause = new Promise<void>((done) => setTimeout(done, 650));
    // With a Cohere key the next line answers what was just said; any failure falls back to the script.
    const written =
      more && live.current.ai && aiSource()
        ? coachLine(live.current.ai, r.current.turns, live.current.lines[next]).catch(() => undefined)
        : Promise.resolve(undefined);
    Promise.all([written, pause]).then(([line]) => {
      if (!r.current.alive || r.current.finished || r.current.idx !== next) return;
      if (more) return say(next, line);
      r.current.finished = true;
      setFinished(true);
      go('idle');
      stopNoise();
      live.current.onDone(r.current.turns);
    });
  };

  const start = useCallback(() => {
    if (started) return;
    setStarted(true);
    startNoise(quieter(noise, maxNoise));
    say(0);
  }, [started, noise, maxNoise, say]);

  /** Tap: start, begin talking, finish talking, or interrupt the coach. */
  const tapOrb = useCallback(() => {
    if (r.current.finished) return;
    if (!started) return start();
    const s = r.current.state;
    if (s === 'listening') return r.current.stopListen();
    if (s === 'speaking') {
      r.current.cancelSpeak();
      r.current.coachEndAt = Date.now();
      return sttSupported() ? beginListening() : go('idle');
    }
    if (s === 'idle') beginListening();
  }, [started, start, beginListening]);

  const pressIn = useCallback(() => {
    if (r.current.finished || !started) return;
    if (r.current.state === 'speaking') {
      r.current.cancelSpeak();
      r.current.coachEndAt = Date.now();
    }
    if (r.current.state !== 'listening' && r.current.state !== 'thinking') beginListening();
  }, [started, beginListening]);

  const pressOut = useCallback(() => {
    if (r.current.state === 'listening') r.current.stopListen();
  }, []);

  const submitTyped = useCallback((text: string, firstKeyAt: number) => {
    const clean = text.trim();
    if (!clean || r.current.finished || r.current.state === 'thinking') return;
    if (r.current.state === 'speaking') {
      r.current.cancelSpeak();
      r.current.coachEndAt = Date.now();
    }
    if (r.current.state === 'listening') r.current.stopListen();
    record({ user: clean, latencyMs: r.current.coachEndAt ? Math.max(0, firstKeyAt - r.current.coachEndAt) : null, durationMs: 0, pausesMs: [], typed: true });
  }, []);

  /** Ends the conversation early and scores what was said so far. */
  const endNow = useCallback(() => {
    if (r.current.finished) return;
    r.current.finished = true;
    r.current.cancelSpeak();
    r.current.stopListen();
    stopNoise();
    setFinished(true);
    go('idle');
    live.current.onDone(r.current.turns);
  }, []);

  useEffect(() => {
    r.current.alive = true;
    return () => {
      r.current.alive = false;
      r.current.cancelSpeak();
      r.current.stopListen();
      stopNoise();
    };
  }, []);

  return { state, bubbles, interim, started, finished, error, mode, canListen: sttSupported(), turnCount: r.current.turns.length, start, tapOrb, pressIn, pressOut, submitTyped, endNow };
}
