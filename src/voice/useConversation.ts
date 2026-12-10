import { isCoach, lookFor } from '@/ui/avatar/looks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeTurn, useServerAi } from '@/ai/client';
import { Line, nextLine } from '@/convo/director';
import type { Plan } from '@/convo/plan';
import type { Turn } from '@/kpi/compute';
import { praiseFacts } from '@/kpi/praise';
import { useApp } from '@/store/useApp';
import { openMic, pausesOf } from './mic';
import { canHear, Heard, listen, quieter, speak, startNoise, stopNoise } from './speech';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';
export type Bubble = { who: 'coach' | 'user'; text: string };

type Options = {
  plan: Plan;
  /** Called once with every user turn when the conversation ends (naturally or early). */
  onDone: (turns: Turn[], extra: { recommended?: string }) => void;
};

/**
 * Runs one voice conversation the way a voice assistant does: the coach speaks,
 * listens hands-free, and answers what the learner actually said. The plan's
 * segments set the goals; the director (AI, or a script as fallback) writes
 * each line. Every user turn is timed from the microphone signal for the KPIs.
 */
export function useConversation({ plan, onDone }: Options) {
  const voice = useApp((s) => s.voice);
  const maxNoise = useApp((s) => s.noise);
  const mode = useApp((s) => s.mode);
  const setApp = useApp((s) => s.set);
  const ptt = mode === 'Push-to-talk';

  const [state, setState] = useState<OrbState>('idle');
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [interim, setInterim] = useState('');
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState('');
  const [segIdx, setSegIdx] = useState(0);
  const [turnCount, setTurnCount] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  /** Who is talking right now: the coach, or the character the coach is playing. */
  const [talker, setTalker] = useState<string>('your coach');
  const [heardSpeech, setHeardSpeech] = useState(false);

  const r = useRef({
    seg: 0,
    inSeg: 0,
    lines: [] as Line[],
    turns: [] as Turn[],
    pending: [] as Promise<void>[],
    coachEndAt: 0,
    lastCoach: '',
    cancelSpeak: () => {},
    stopListen: () => {},
    alive: true,
    state: 'idle' as OrbState,
    finished: false,
    closing: false,
    transitioning: false,
    recommended: undefined as string | undefined,
    discard: false,
  });
  const live = useRef({ plan, onDone, voice, ptt, maxNoise });
  live.current = { plan, onDone, voice, ptt, maxNoise };

  const go = (next: OrbState) => {
    r.current.state = next;
    setState(next);
  };

  const finish = useCallback(async () => {
    if (r.current.finished) return;
    r.current.finished = true;
    r.current.cancelSpeak();
    r.current.stopListen();
    stopNoise();
    setFinished(true);
    go('thinking');
    // Wait (briefly) for any transcripts that keep fillers, so the KPIs use them.
    await Promise.race([Promise.all(r.current.pending), new Promise((res) => setTimeout(res, 6000))]);
    if (!r.current.alive) return;
    go('idle');
    live.current.onDone(r.current.turns, { recommended: r.current.recommended });
  }, []);

  /** Ends the turn a little later for people who pause to think. */
  const silenceMs = () => {
    const pauses = r.current.turns.flatMap((t) => t.pausesMs);
    const long = pauses.filter((p) => p >= 1200).length;
    return long >= 2 ? 2600 : 1900;
  };

  const beginListening = useCallback(() => {
    if (r.current.finished || !canHear()) return go('idle');
    setInterim('');
    setError('');
    setHeardSpeech(false);
    go('listening');
    r.current.stopListen = listen({
      silenceMs: live.current.ptt ? 0 : silenceMs(),
      noSpeechMs: live.current.ptt ? 0 : 15000,
      onInterim: (t) => r.current.alive && setInterim(t),
      onSpeechStart: () => r.current.alive && setHeardSpeech(true),
      onError: (code) => {
        if (!r.current.alive) return;
        setError(
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'Microphone access is off. Allow it in your browser settings, or type your reply below.'
            : code === 'no-mic'
              ? 'No microphone found. You can type your reply below.'
              : 'I could not hear that. Tap the coach to try again, or type your reply.',
        );
      },
      onEnd: (heard) => {
        if (!r.current.alive || r.current.finished) return;
        setInterim('');
        if (r.current.discard) {
          r.current.discard = false;
          return;
        }
        handleHeard(heard);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const say = useCallback(
    (text: string, then: 'listen' | 'finish' | (() => void) = 'listen', as: 'role' | 'coach' = 'role') => {
      r.current.lastCoach = text;
      r.current.lines.push({ who: 'coach', text, seg: r.current.seg });
      setBubbles((b) => [...b, { who: 'coach', text }]);
      // Characters get their own look and voice; the coach keeps the learner's chosen voice.
      const who = as === 'coach' ? 'your coach' : live.current.plan.segments[r.current.seg]?.speaker ?? 'your coach';
      setTalker(who);
      go('speaking');
      r.current.cancelSpeak = speak(
        text,
        isCoach(who) ? live.current.voice : lookFor(who).voice,
        () => {
          if (!r.current.alive) return;
          setSpeaking(false);
          r.current.coachEndAt = Date.now();
          if (then === 'finish') return finish();
          if (typeof then === 'function') return then();
          if (!live.current.ptt) beginListening();
          else go('idle');
        },
        { onStart: () => r.current.alive && setSpeaking(true) },
      );
    },
    [beginListening, finish],
  );

  const respond = useCallback(async () => {
    const plan = live.current.plan;
    const seg = plan.segments[r.current.seg];
    r.current.inSeg += 1;
    go('thinking');
    const segTurns = r.current.turns.filter((t) => t.segment === seg.key);
    const facts = praiseFacts(segTurns, { phrases: seg.phrases, askBackNatural: seg.askBack });
    // For the closing line, praise the whole conversation.
    const isLast = r.current.seg === plan.segments.length - 1;
    const allFacts = isLast ? praiseFacts(r.current.turns, { phrases: seg.phrases }) : facts;
    const next = await nextLine(plan, r.current.seg, r.current.lines, r.current.inSeg, isLast ? allFacts : facts);
    if (!r.current.alive || r.current.finished) return;
    if (next.lesson) r.current.recommended = next.lesson;
    if (next.done && isLast) {
      r.current.closing = true;
      return say(next.say, 'finish', 'coach');
    }
    if (next.done) {
      // Close this part, pause, then start the next one as its own lines: the coach's
      // cue, then the new character's first line. Never one long run-on reply.
      const tr = next.transition ?? { cue: plan.segments[r.current.seg + 1]?.cue, opener: plan.segments[r.current.seg + 1]?.opener ?? '' };
      r.current.transitioning = true;
      const startNext = () => {
        if (!r.current.alive || r.current.finished || r.current.closing) return;
        r.current.seg += 1;
        r.current.inSeg = 0;
        setSegIdx(r.current.seg);
        startNoise(quieter(plan.segments[r.current.seg].noise, live.current.maxNoise));
        setTimeout(() => {
          if (!r.current.alive || r.current.finished || r.current.closing) return;
          r.current.transitioning = false;
          say(tr.opener);
        }, 700);
      };
      return say(next.say, () => {
        setTimeout(() => {
          if (!r.current.alive || r.current.finished || r.current.closing) return;
          if (tr.cue) say(tr.cue, startNext, 'coach');
          else startNext();
        }, 500);
      }, 'coach');
    }
    say(next.say);
  }, [say]);

  const record = (turn: Turn, blob: Blob | null) => {
    const i = r.current.turns.length;
    r.current.turns.push(turn);
    r.current.lines.push({ who: 'user', text: turn.user, seg: r.current.seg });
    setBubbles((b) => [...b, { who: 'user', text: turn.user }]);
    setTurnCount(r.current.turns.length);
    // A transcript that keeps "um" and "uh" replaces the browser's text for the KPIs.
    if (blob && useServerAi.getState().transcribe) {
      const p = transcribeTurn(blob).then((res) => {
        if (res?.text) r.current.turns[i] = { ...r.current.turns[i], user: res.text, transcript: 'whisper' };
      });
      r.current.pending.push(p.catch(() => {}));
    }
  };

  const handleHeard = async (heard: Heard) => {
    const plan = live.current.plan;
    const seg = plan.segments[r.current.seg];
    const a = heard.audio;
    const spoke = !!a?.speechStartAt;
    let text = heard.text;
    let transcript: Turn['transcript'] = 'browser';
    // No recogniser in this browser: the server transcribes the recording instead.
    if (!text && spoke && a?.blob && useServerAi.getState().transcribe) {
      go('thinking');
      const res = await transcribeTurn(a.blob);
      if (!r.current.alive || r.current.finished) return;
      text = res?.text ?? '';
      transcript = 'whisper';
    }
    if (!text.trim()) {
      go('idle');
      if (spoke) setError('I heard you but could not make out the words. Try again, or type your reply.');
      return;
    }
    const turn: Turn = {
      coach: r.current.lastCoach,
      user: text.trim(),
      latencyMs: a?.speechStartAt && r.current.coachEndAt ? Math.max(0, a.speechStartAt - r.current.coachEndAt) : null,
      durationMs: a?.speechStartAt && a.speechEndAt ? Math.max(0, a.speechEndAt - a.speechStartAt) : 0,
      pausesMs: a ? pausesOf(a.spans) : [],
      timing: a ? 'audio' : 'recognizer',
      transcript,
      askBackNatural: seg.askBack,
      segment: seg.key,
    };
    record(turn, transcript === 'browser' ? a?.blob ?? null : null);
    respond();
  };

  const start = useCallback(() => {
    if (r.current.state !== 'idle' || started) return;
    setStarted(true);
    // Ask for the microphone inside the tap, so browsers show the prompt.
    openMic().catch(() => {});
    const first = live.current.plan.segments[0];
    startNoise(quieter(first.noise, live.current.maxNoise));
    say(first.opener);
  }, [started, say]);

  /** Tap the coach: start, talk, finish talking, or interrupt. */
  const tap = useCallback(() => {
    if (r.current.finished) return;
    if (!started) return start();
    const s = r.current.state;
    if (s === 'listening') return r.current.stopListen();
    if (s === 'speaking') {
      if (r.current.closing || r.current.transitioning) return;
      r.current.cancelSpeak();
      setSpeaking(false);
      r.current.coachEndAt = Date.now();
      return beginListening();
    }
    if (s === 'idle') beginListening();
  }, [started, start, beginListening]);

  /** Push-to-talk: hold to talk, release to send. */
  const pressIn = useCallback(() => {
    if (r.current.finished || !started) return;
    if (r.current.state === 'speaking' && !r.current.closing && !r.current.transitioning) {
      r.current.cancelSpeak();
      setSpeaking(false);
      r.current.coachEndAt = Date.now();
    }
    if (r.current.state !== 'listening' && r.current.state !== 'thinking' && r.current.state !== 'speaking') beginListening();
  }, [started, beginListening]);

  const pressOut = useCallback(() => {
    if (r.current.state === 'listening') r.current.stopListen();
  }, []);

  /** "I'm done": end the current turn now. */
  const doneTalking = useCallback(() => {
    if (r.current.state === 'listening') r.current.stopListen();
  }, []);

  const setPtt = useCallback(
    (on: boolean) => {
      setApp({ mode: on ? 'Push-to-talk' : 'Hands-free' });
      live.current.ptt = on;
      if (!on && r.current.state === 'idle' && started && !r.current.finished) beginListening();
    },
    [setApp, started, beginListening],
  );

  const submitTyped = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean || r.current.finished || r.current.state === 'thinking') return;
      if (r.current.state === 'speaking') {
        if (r.current.closing || r.current.transitioning) return;
        r.current.cancelSpeak();
        setSpeaking(false);
      }
      if (r.current.state === 'listening') {
        // Throw away the open listening turn; the typed reply replaces it.
        r.current.discard = true;
        r.current.stopListen();
      }
      const seg = live.current.plan.segments[r.current.seg];
      record(
        { coach: r.current.lastCoach, user: clean, latencyMs: null, durationMs: 0, pausesMs: [], typed: true, timing: 'typed', transcript: 'typed', askBackNatural: seg.askBack, segment: seg.key },
        null,
      );
      respond();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [respond],
  );

  /** Ends the conversation with a short spoken goodbye (thanks, praise, a recommendation), then finishes. */
  const wrapUp = useCallback(async () => {
    if (r.current.finished || r.current.closing) return;
    if (!r.current.turns.length) return finish();
    r.current.transitioning = false;
    r.current.closing = true;
    r.current.cancelSpeak();
    r.current.stopListen();
    setSpeaking(false);
    go('thinking');
    const plan = live.current.plan;
    const last = plan.segments.length - 1;
    // Ask for the closing as if the last part had reached its limit.
    const closingPlan: Plan = { ...plan, segments: plan.segments.map((sg, i) => (i === last ? { ...sg, minTurns: 0, maxTurns: 0 } : sg)) };
    const seg = plan.segments[last];
    const next = await nextLine(closingPlan, last, r.current.lines, 1, praiseFacts(r.current.turns, { phrases: seg.phrases }));
    if (!r.current.alive || r.current.finished) return;
    if (next.lesson) r.current.recommended = next.lesson;
    say(next.say, 'finish', 'coach');
  }, [finish, say]);

  useEffect(() => {
    r.current.alive = true;
    return () => {
      r.current.alive = false;
      r.current.cancelSpeak();
      r.current.stopListen();
      stopNoise();
    };
  }, []);

  const seg = plan.segments[segIdx];
  return {
    state,
    bubbles,
    interim,
    started,
    finished,
    error,
    ptt,
    speaking,
    talker,
    heardSpeech,
    canListen: canHear(),
    turnCount,
    segIdx,
    segCount: plan.segments.length,
    segment: seg,
    start,
    tap,
    pressIn,
    pressOut,
    doneTalking,
    setPtt,
    submitTyped,
    endNow: finish,
    wrapUp,
  };
}

export type Convo = ReturnType<typeof useConversation>;
