// Voice engine. Listening uses the browser's Web Speech API. Speaking uses
// Cartesia through the app's server when a key is set, else the browser's voice.

import type { Noise } from '@/content';
import { openMic, startTurn, TurnAudio } from './mic';

const w: any = typeof window !== 'undefined' ? window : undefined;
const Recognition: any = w ? w.SpeechRecognition || w.webkitSpeechRecognition : undefined;

export const sttSupported = () => !!Recognition;
/** True when a turn can be heard at all: by the recogniser, or recorded for the server to transcribe. */
export const canHear = () => !!Recognition || (!!w?.navigator?.mediaDevices?.getUserMedia && !!w?.MediaRecorder);
export const ttsSupported = () => !!(w && w.speechSynthesis && w.SpeechSynthesisUtterance);

const FEMALE = /samantha|ava|allison|susan|zira|aria|jenny|michelle|google us english|female|victoria|karen|nicky|flo|shelley|sandy|kathy|emma|joanna|salli/i;
const MALE = /alex|aaron|david|guy|mark|tom|evan|nathan|reed|\bmale|daniel|andrew|brian|christopher|eric|roger|steffan|eddy|rocko|matthew|joey/i;
// macOS ships joke and robot voices that must never be the coach.
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|grandma|grandpa|deranged|hysterical/i;
const NATURAL = /natural|neural|enhanced|premium|siri/i;

const isMale = (name: string) => MALE.test(name) && !/female/i.test(name);

/**
 * Ranks the installed voices and returns the most human-sounding one.
 * Order: Google's US voice, other natural US voices, Google's other English
 * voices, then whatever the device has. The wrong gender is never preferred.
 */
function pickVoice(pref: string): any {
  const voices: any[] = w.speechSynthesis.getVoices() ?? [];
  const wantMale = pref === 'Male voice';
  let best: any;
  let bestScore = -1;
  for (const v of voices) {
    const name: string = v.name ?? '';
    if (!/^en/i.test(v.lang) || NOVELTY.test(name)) continue;
    const us = /en[-_]US/i.test(v.lang);
    const google = /^google/i.test(name);
    const male = isMale(name);
    const known = male || FEMALE.test(name);
    let score = 0;
    if (known && male === wantMale) score += 100;
    else if (!known) score += 40;
    if (google && us) score += 50;
    else if (NATURAL.test(name) && us) score += 40;
    else if (google) score += 30;
    else if (NATURAL.test(name)) score += 20;
    if (us) score += 5;
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}

/** Name of the voice the coach will use, for display. Empty if none is loaded yet. */
export function voiceName(pref: string): string {
  return ttsSupported() ? pickVoice(pref)?.name ?? '' : '';
}

if (ttsSupported()) {
  // Voices load lazily in most browsers; asking early makes the first line sound right.
  w.speechSynthesis.getVoices();
}

/** Google's voices stop mid-line after about 15 seconds, so long lines go one sentence at a time. */
function sentences(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Speaks with the browser's own voice. Calls `done` once when the line ends or fails. */
function browserSpeak(text: string, pref: string, done: () => void, rate = 1): () => void {
  const voice = pickVoice(pref);
  const google = /^google/i.test(voice?.name ?? '');
  const parts = sentences(text);
  w.speechSynthesis.cancel();
  parts.forEach((part, i) => {
    const u = new w.SpeechSynthesisUtterance(part);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-US';
    u.rate = rate;
    // Shifting the pitch makes Google's voices sound synthetic, so they play as recorded.
    u.pitch = google ? 1 : pref === 'Male voice' ? 0.9 : 1.05;
    if (i === parts.length - 1) u.onend = done;
    u.onerror = done;
    w.speechSynthesis.speak(u);
  });
  return () => w.speechSynthesis.cancel();
}

// Cartesia gives the coach a human-sounding voice. The key stays on the server
// (see app/api/voice+api.ts); the browser only asks whether one is set.
let cartesia: Promise<boolean> | undefined;
export function cartesiaReady(): Promise<boolean> {
  if (!w || typeof fetch === 'undefined') return Promise.resolve(false);
  return (cartesia ??= fetch('/api/voice')
    .then((r) => r.json())
    .then((j) => !!j?.ready)
    .catch(() => false));
}
if (w) cartesiaReady();

// One shared player: once it has played after a tap, phones let it play again without one.
let player: any;
const clips = new Map<string, Promise<string>>();

function clipUrl(text: string, pref: string, slow: boolean, signal?: AbortSignal): Promise<string> {
  const id = `${pref}|${slow ? 's' : 'n'}|${text}`;
  const hit = clips.get(id);
  if (hit) return hit;
  const p = fetch('/api/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice: pref, speed: slow ? 'slow' : undefined }),
    signal,
  }).then(async (res) => {
    if (!res.ok) throw new Error(`voice ${res.status}`);
    return URL.createObjectURL(await res.blob());
  });
  p.catch(() => clips.delete(id));
  if (clips.size > 60) clips.clear();
  clips.set(id, p);
  return p;
}

// Loudness of the coach's voice, for the avatar's mouth. Read from the audio
// itself when the browser allows it, otherwise simulated while speaking.
let outAnalyser: any;
let outBuf: Float32Array<ArrayBuffer> | undefined;
let speakingSince = 0;
let speakingNow = false;

function attachMeter() {
  if (outAnalyser || !player) return;
  const AC = w.AudioContext || w.webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    if (ctx.state !== 'running') {
      // A suspended context would silence the player, so leave it alone.
      ctx.close?.();
      return;
    }
    const src = ctx.createMediaElementSource(player);
    outAnalyser = ctx.createAnalyser();
    outAnalyser.fftSize = 512;
    outBuf = new Float32Array(new ArrayBuffer(outAnalyser.fftSize * 4));
    src.connect(outAnalyser);
    outAnalyser.connect(ctx.destination);
  } catch {
    outAnalyser = undefined;
  }
}

/** How loud the coach is right now, 0 to 1. */
export function speakingLevel(): number {
  if (!speakingNow) return 0;
  if (outAnalyser && outBuf && player && !player.paused) {
    outAnalyser.getFloatTimeDomainData(outBuf);
    let sum = 0;
    for (let i = 0; i < outBuf.length; i++) sum += outBuf[i] * outBuf[i];
    return Math.min(1, Math.sqrt(sum / outBuf.length) * 6);
  }
  // Browser voice or no meter: a natural-looking syllable rhythm.
  const t = (Date.now() - speakingSince) / 1000;
  return Math.max(0, 0.45 + 0.35 * Math.sin(t * 13) + 0.2 * Math.sin(t * 5.3));
}

/**
 * Speaks a line. With Cartesia on the server, each sentence is fetched as soon as
 * the line is known and played in order, so the first words start quickly.
 * Falls back to the best browser voice if Cartesia is slow or fails.
 * Returns a function that cancels it. `onStart` fires when sound begins.
 */
export function speak(text: string, pref: string, onEnd: () => void, opts: { slow?: boolean; onStart?: () => void } = {}): () => void {
  let finished = false;
  let stop = () => {};
  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    speakingNow = true;
    speakingSince = Date.now();
    opts.onStart?.();
  };
  const abort = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const done = () => {
    if (finished) return;
    finished = true;
    speakingNow = false;
    clearTimeout(guard);
    onEnd();
  };
  // If nothing can speak (or it silently fails), keep the conversation moving.
  const guard = setTimeout(done, w ? 8000 + text.length * 95 : 600 + text.length * 45);
  const cancel = () => {
    finished = true;
    speakingNow = false;
    clearTimeout(guard);
    abort?.abort();
    stop();
  };
  const fallback = (from = 0, parts = sentences(text)) => {
    if (finished) return;
    if (!ttsSupported()) return;
    begin();
    stop = browserSpeak(parts.slice(from).join(' '), pref, done, opts.slow ? 0.75 : 1);
  };
  if (!w) return cancel;

  cartesiaReady().then(async (ready) => {
    if (finished) return;
    if (!ready || !abort || typeof Audio === 'undefined') return fallback();
    const parts = sentences(text);
    const urls = parts.map((p) => clipUrl(p, pref, !!opts.slow, abort.signal));
    urls.forEach((u) => u.catch(() => {}));
    player ??= new Audio();
    attachMeter();
    for (let i = 0; i < parts.length; i++) {
      if (finished) return;
      let url: string;
      try {
        url = await Promise.race([urls[i], new Promise<string>((_, no) => setTimeout(() => no(new Error('slow')), i === 0 ? 5000 : 8000))]);
      } catch {
        return fallback(i, parts);
      }
      if (finished) return;
      const ok = await new Promise<boolean>((resolve) => {
        player.onended = () => resolve(true);
        player.onerror = () => resolve(false);
        player.src = url;
        stop = () => {
          player.onended = null;
          player.onerror = null;
          player.pause();
          resolve(true);
        };
        player
          .play()
          .then(begin)
          .catch(() => resolve(false));
      });
      if (!ok) return fallback(i, parts);
    }
    done();
  });
  return cancel;
}

export type Heard = {
  /** What the browser's recogniser heard (live captions). May be empty. */
  text: string;
  /** Measured from the audio signal. Null if the microphone meter was unavailable. */
  audio: TurnAudio | null;
};

type ListenOpts = {
  /** End by itself after this much silence once the user has spoken. 0 = only when stopped (push-to-talk). */
  silenceMs: number;
  /** Give up if nobody speaks for this long. 0 = never. */
  noSpeechMs: number;
  onInterim: (text: string) => void;
  onSpeechStart?: () => void;
  onEnd: (heard: Heard) => void;
  onError: (code: string) => void;
};

/**
 * Listens to one user turn. Timing comes from the microphone meter (mic.ts);
 * the browser recogniser, where available, supplies live captions and text.
 * Returns a function that ends the turn now.
 */
export function listen(opts: ListenOpts): () => void {
  let ended = false;
  let text = '';
  let rec: any;
  let recDone: Promise<void> = Promise.resolve();
  let turn: { stop: () => Promise<TurnAudio> } | undefined;
  let fallbackSilence: any;
  let fallbackNoSpeech: any;
  let wanted = true;

  const stopRec = () => {
    wanted = false;
    try {
      rec?.stop();
    } catch {}
  };

  const finish = async () => {
    if (ended) return;
    ended = true;
    clearTimeout(fallbackSilence);
    clearTimeout(fallbackNoSpeech);
    const audioP = turn ? turn.stop() : Promise.resolve(null);
    stopRec();
    // Give the recogniser a moment to deliver its final words.
    await Promise.race([recDone, new Promise((r) => setTimeout(r, 900))]);
    const audio = await audioP;
    opts.onEnd({ text: text.trim(), audio });
  };

  if (Recognition) {
    rec = new Recognition();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    let resolveRec: () => void;
    recDone = new Promise<void>((r) => (resolveRec = r));
    let base = '';
    rec.onresult = (e: any) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
      t = (base + ' ' + t).replace(/\s+/g, ' ').trim();
      if (!t) return;
      text = t;
      opts.onInterim(t);
      if (!turn) {
        // No microphone meter: fall back to the recogniser for turn-taking.
        clearTimeout(fallbackNoSpeech);
        if (opts.silenceMs > 0) {
          clearTimeout(fallbackSilence);
          fallbackSilence = setTimeout(finish, opts.silenceMs);
        }
      }
    };
    rec.onerror = (e: any) => {
      if (e.error && e.error !== 'no-speech' && e.error !== 'aborted') opts.onError(e.error);
    };
    rec.onend = () => {
      // Chrome ends long sessions by itself; keep listening while the turn is open.
      if (wanted && !ended) {
        base = text;
        try {
          rec.start();
          return;
        } catch {}
      }
      resolveRec();
    };
    try {
      rec.start();
    } catch {
      opts.onError('start-failed');
    }
  }

  openMic()
    .then((m) => {
      if (ended) return;
      turn = startTurn(m, { silenceMs: opts.silenceMs, noSpeechMs: opts.noSpeechMs, onSpeechStart: opts.onSpeechStart, onAutoEnd: () => finish() });
    })
    .catch((e) => {
      if (ended) return;
      if (!Recognition) {
        ended = true;
        opts.onError(e?.name === 'NotAllowedError' ? 'not-allowed' : 'no-mic');
        return;
      }
      if (opts.noSpeechMs > 0) fallbackNoSpeech = setTimeout(finish, opts.noSpeechMs);
    });

  return () => {
    finish();
  };
}

// ---- Café background noise (generated, so there is no audio file to license) ----

let ctx: any;
let gain: any;
let source: any;
const LEVEL: Record<Noise, number> = { off: 0, low: 0.025, medium: 0.05, high: 0.09 };
const ORDER: Noise[] = ['off', 'low', 'medium', 'high'];

export const quieter = (a: Noise, b: Noise): Noise => (ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b);

export function startNoise(level: Noise) {
  stopNoise();
  const AC = w && (w.AudioContext || w.webkitAudioContext);
  if (!AC || level === 'off') return;
  try {
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const seconds = 4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown noise with a slow swell: sounds like a room full of people.
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5 * (0.75 + 0.25 * Math.sin((i / data.length) * Math.PI * 6));
    }
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    gain = ctx.createGain();
    gain.gain.value = LEVEL[level];
    source.connect(gain).connect(ctx.destination);
    source.start();
  } catch {}
}

export function stopNoise() {
  try { source?.stop(); } catch {}
  source = undefined;
}
