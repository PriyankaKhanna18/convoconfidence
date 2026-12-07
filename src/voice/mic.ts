// Microphone meter: measures when the user actually starts and stops speaking,
// straight from the audio signal (energy-based voice activity detection), and
// records the turn so it can be transcribed with fillers kept.
//
// Why not the browser's speech recogniser? Its results arrive 0.3 to 1.5 s after
// the words were spoken, so any timing taken from it is late by an unknown amount.

const w: any = typeof window !== 'undefined' ? window : undefined;

export type SpeechSpan = { start: number; end: number };

export type TurnAudio = {
  /** Epoch ms when speech first started in this turn, or null if none was detected. */
  speechStartAt: number | null;
  speechEndAt: number | null;
  /** Each stretch of continuous speech, in epoch ms. Gaps between them are pauses. */
  spans: SpeechSpan[];
  blob: Blob | null;
  mime: string;
};

type MicState = { stream: MediaStream; ctx: AudioContext; analyser: AnalyserNode; buf: Float32Array<ArrayBuffer> };
let mic: MicState | undefined;
let opening: Promise<MicState> | undefined;

export const micSupported = () => !!w?.navigator?.mediaDevices?.getUserMedia && !!(w.AudioContext || w.webkitAudioContext);

/** Asks for the microphone once and keeps it open for the rest of the visit. */
export function openMic(): Promise<MicState> {
  if (mic) return Promise.resolve(mic);
  if (!micSupported()) return Promise.reject(new Error('unsupported'));
  return (opening ??= (async () => {
    try {
      const stream: MediaStream = await w.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      const AC = w.AudioContext || w.webkitAudioContext;
      const ctx: AudioContext = new AC();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      mic = { stream, ctx, analyser, buf: new Float32Array(new ArrayBuffer(analyser.fftSize * 4)) };
      return mic;
    } finally {
      opening = undefined;
    }
  })());
}

/** 'granted', 'denied' or 'prompt' (unknown counts as prompt). */
export async function micPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (mic) return 'granted';
  try {
    const s = await w?.navigator?.permissions?.query({ name: 'microphone' });
    return s?.state === 'granted' || s?.state === 'denied' ? s.state : 'prompt';
  } catch {
    return 'prompt';
  }
}

let level = 0;
/** Current input loudness, 0 to 1, for the listening animation. */
export const micLevel = () => level;

function rms(m: MicState): number {
  m.analyser.getFloatTimeDomainData(m.buf);
  let sum = 0;
  for (let i = 0; i < m.buf.length; i++) sum += m.buf[i] * m.buf[i];
  return Math.sqrt(sum / m.buf.length);
}

const FRAME_MS = 20;
const ONSET_FRAMES = 3; // 60 ms of sound before it counts as speech
const HANGOVER_MS = 250; // shorter gaps are part of a word, not a pause

export type TurnOpts = {
  /** End the turn after this much silence once speech has started. 0 = only on stop(). */
  silenceMs: number;
  /** End the turn if nobody speaks for this long. 0 = never. */
  noSpeechMs: number;
  onSpeechStart?: () => void;
  onAutoEnd: () => void;
};

const pickMime = () => {
  const MR = w?.MediaRecorder;
  if (!MR) return '';
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MR.isTypeSupported?.(t)) ?? '';
};

/**
 * Tracks one user turn. Call the returned stop() to end it early (push-to-talk,
 * "I'm done", typing). The result resolves once recording has flushed.
 */
export function startTurn(m: MicState, opts: TurnOpts): { stop: () => Promise<TurnAudio> } {
  if (m.ctx.state === 'suspended') m.ctx.resume().catch(() => {});
  const spans: SpeechSpan[] = [];
  let floor = 0.004;
  let above = 0;
  let runStart = 0;
  let inSpeech = false;
  let lastVoice = 0;
  const began = Date.now();
  let ended = false;

  const mime = pickMime();
  const chunks: Blob[] = [];
  let rec: MediaRecorder | undefined;
  try {
    if (mime) {
      rec = new w.MediaRecorder(m.stream, { mimeType: mime, audioBitsPerSecond: 32000 });
      rec!.ondataavailable = (e: BlobEvent) => e.data.size && chunks.push(e.data);
      rec!.start(250);
    }
  } catch {
    rec = undefined;
  }

  const tick = setInterval(() => {
    const now = Date.now();
    const v = rms(m);
    level = Math.min(1, v * 12);
    // The noise floor follows quiet moments quickly and loud ones slowly.
    floor = v < floor ? floor * 0.9 + v * 0.1 : Math.min(floor * 1.002, 0.05);
    const threshold = Math.max(floor * 3, 0.01);
    if (v > threshold) {
      if (above === 0) runStart = now - FRAME_MS;
      above++;
      lastVoice = now;
      if (!inSpeech && above >= ONSET_FRAMES) {
        inSpeech = true;
        const prev = spans[spans.length - 1];
        // A gap shorter than the hangover joins the previous span.
        if (prev && runStart - prev.end < HANGOVER_MS) prev.end = now;
        else {
          spans.push({ start: runStart, end: now });
          if (spans.length === 1) opts.onSpeechStart?.();
        }
      } else if (inSpeech) spans[spans.length - 1].end = now;
    } else {
      above = 0;
      if (inSpeech && now - lastVoice >= HANGOVER_MS) inSpeech = false;
    }
    if (opts.silenceMs > 0 && spans.length && !inSpeech && now - lastVoice >= opts.silenceMs) finish(true);
    else if (opts.noSpeechMs > 0 && !spans.length && now - began >= opts.noSpeechMs) finish(true);
  }, FRAME_MS);

  let resolveDone: (a: TurnAudio) => void;
  const done = new Promise<TurnAudio>((r) => (resolveDone = r));

  function finish(auto: boolean) {
    if (ended) return;
    ended = true;
    clearInterval(tick);
    level = 0;
    const result = (): TurnAudio => ({
      speechStartAt: spans[0]?.start ?? null,
      speechEndAt: spans[spans.length - 1]?.end ?? null,
      spans,
      blob: chunks.length ? new Blob(chunks, { type: mime }) : null,
      mime,
    });
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => resolveDone(result());
      try {
        rec.stop();
      } catch {
        resolveDone(result());
      }
    } else resolveDone(result());
    if (auto) opts.onAutoEnd();
  }

  return {
    stop: () => {
      finish(false);
      return done;
    },
  };
}

/** Pauses inside a turn (gaps between speech spans), in ms. */
export const pausesOf = (spans: SpeechSpan[]) => spans.slice(1).map((s, i) => s.start - spans[i].end).filter((g) => g >= HANGOVER_MS);
