// Voice engine. Listening uses the browser's Web Speech API. Speaking uses
// Cartesia through the app's server when a key is set, else the browser's voice.

import type { Noise } from '@/content';

const w: any = typeof window !== 'undefined' ? window : undefined;
const Recognition: any = w ? w.SpeechRecognition || w.webkitSpeechRecognition : undefined;

export const sttSupported = () => !!Recognition;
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
function browserSpeak(text: string, pref: string, done: () => void): () => void {
  const voice = pickVoice(pref);
  const google = /^google/i.test(voice?.name ?? '');
  const parts = sentences(text);
  w.speechSynthesis.cancel();
  parts.forEach((part, i) => {
    const u = new w.SpeechSynthesisUtterance(part);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-US';
    u.rate = 1;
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
const clips = new Map<string, string>();

async function clipUrl(text: string, pref: string, signal: AbortSignal): Promise<string> {
  const id = `${pref}|${text}`;
  const hit = clips.get(id);
  if (hit) return hit;
  const res = await fetch('/api/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice: pref }),
    signal,
  });
  if (!res.ok) throw new Error(`voice ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  if (clips.size > 40) clips.clear();
  clips.set(id, url);
  return url;
}

/**
 * Speaks a line. Uses Cartesia when the server has a key, and the best browser
 * voice otherwise or if Cartesia is slow or fails. Returns a function that cancels it.
 */
export function speak(text: string, pref: string, onEnd: () => void): () => void {
  let finished = false;
  let stop = () => {};
  const abort = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const done = () => {
    if (finished) return;
    finished = true;
    clearTimeout(guard);
    onEnd();
  };
  // If nothing can speak (or it silently fails), keep the conversation moving.
  const guard = setTimeout(done, w ? 6000 + text.length * 95 : 600 + text.length * 45);
  const cancel = () => {
    finished = true;
    clearTimeout(guard);
    abort?.abort();
    stop();
  };
  const fallback = () => {
    if (finished) return;
    if (!ttsSupported()) return;
    stop = browserSpeak(text, pref, done);
  };
  if (!w) return cancel;

  cartesiaReady().then(async (ready) => {
    if (finished) return;
    if (!ready || !abort || typeof Audio === 'undefined') return fallback();
    const slow = setTimeout(() => abort.abort(), 5000);
    try {
      const url = await clipUrl(text, pref, abort.signal);
      clearTimeout(slow);
      if (finished) return;
      player ??= new Audio();
      player.onended = done;
      player.onerror = () => fallback();
      player.src = url;
      stop = () => {
        player.onended = null;
        player.onerror = null;
        player.pause();
      };
      await player.play();
    } catch {
      clearTimeout(slow);
      if (player) {
        player.onended = null;
        player.onerror = null;
      }
      stop = () => {};
      fallback();
    }
  });
  return cancel;
}

export type Heard = {
  text: string;
  /** Time of the first recognised word, or null if nothing was heard. */
  firstWordAt: number | null;
  durationMs: number;
  pausesMs: number[];
};

type ListenOpts = {
  /** Stop by itself after this much silence once the user has spoken. 0 = never (push-to-talk). */
  silenceMs: number;
  onInterim: (text: string) => void;
  onEnd: (heard: Heard) => void;
  onError: (code: string) => void;
};

/** Listens to one user turn. Returns a function that ends the turn now. */
export function listen(opts: ListenOpts): () => void {
  const rec = new Recognition();
  rec.lang = 'en-US';
  rec.continuous = true;
  rec.interimResults = true;

  let text = '';
  let firstWordAt: number | null = null;
  let lastAt = 0;
  const pausesMs: number[] = [];
  let silence: any;
  let ended = false;
  const noSpeech = setTimeout(() => stop(), 9000);

  const stop = () => {
    try { rec.stop(); } catch {}
  };

  rec.onresult = (e: any) => {
    const now = Date.now();
    let t = '';
    for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
    t = t.replace(/\s+/g, ' ').trim();
    if (!t) return;
    if (firstWordAt == null) {
      firstWordAt = now;
      clearTimeout(noSpeech);
    } else if (t !== text && now - lastAt >= 700) {
      // The recogniser went quiet between words: count it as a pause.
      pausesMs.push(now - lastAt - 300);
    }
    if (t !== text) lastAt = now;
    text = t;
    opts.onInterim(t);
    if (opts.silenceMs > 0) {
      clearTimeout(silence);
      silence = setTimeout(stop, opts.silenceMs);
    }
  };
  rec.onerror = (e: any) => {
    if (e.error && e.error !== 'no-speech' && e.error !== 'aborted') opts.onError(e.error);
  };
  rec.onend = () => {
    if (ended) return;
    ended = true;
    clearTimeout(noSpeech);
    clearTimeout(silence);
    opts.onEnd({ text, firstWordAt, durationMs: firstWordAt == null ? 0 : Math.max(0, lastAt - firstWordAt), pausesMs });
  };

  try {
    rec.start();
  } catch {
    opts.onError('start-failed');
  }
  return stop;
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
