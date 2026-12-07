// Speech KPIs. Everything here is plain arithmetic on timestamps and
// transcripts, so the same session always gets the same score. No AI model
// is ever asked for a number.

export type Turn = {
  coach: string;
  user: string;
  /** ms from the coach finishing to the user's first word. null if unknown. */
  latencyMs: number | null;
  /** ms from first word to last word of the user's turn. 0 if typed. */
  durationMs: number;
  /** Lengths (ms) of silences of 250 ms or more inside the turn. */
  pausesMs: number[];
  typed?: boolean;
  /** False for turns where asking a question back would not be natural. */
  askBackNatural?: boolean;
  /** Where the timing came from. 'audio' = measured from the microphone signal; 'recognizer' = estimated, not used for KPIs. */
  timing?: 'audio' | 'recognizer' | 'typed';
  /** Where the words came from. Browser recognisers delete "um" and "uh", so only 'whisper' turns count for fillers. */
  transcript?: 'whisper' | 'browser' | 'typed';
  /** Which part of the conversation this turn belongs to. */
  segment?: string;
};

export type Kpis = {
  words: number;
  turns: number;
  latencyS: number | null;
  longSilencesPerMin: number | null;
  pausesPer100: number | null;
  meanPauseS: number | null;
  /** null when no turn had a filler-preserving transcript. */
  fillersPer100: number | null;
  speechRateWpm: number | null;
  repairsPer100: number;
  askBackRate: number | null;
  wordsPerTurn: number;
  oneWordTurns: number;
  mattr: number;
};

export type GroupScores = {
  responsiveness: number | null;
  breakdown: number | null;
  repair: number | null;
  interaction: number | null;
  felt: number | null;
};

export const TARGETS = {
  latencyS: 1.0,
  longSilencesPerMin: 1,
  pausesPer100: 6,
  meanPauseS: 0.7,
  fillersPer100: 4,
  repairsPer100: 5,
  askBackRate: 0.5,
  wordsPerTurn: [8, 40] as const,
  speechRateWpm: [110, 170] as const,
};

export const WEIGHTS = { responsiveness: 0.25, breakdown: 0.25, repair: 0.15, interaction: 0.15, felt: 0.2 };

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+(?:['’][a-z]+)?/g) ?? []).map((w) => w.replace('’', "'"));
}

const FILLER_WORDS = new Set(['um', 'umm', 'uhm', 'uh', 'uhh', 'er', 'erm', 'hmm', 'mm', 'ah']);
const LIKE_LEADS = new Set(['was', "it's", "i'm", 'just', 'and', 'so', 'um', 'uh', 'like', 'but']);

export function countFillers(words: string[]): number {
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (FILLER_WORDS.has(w)) n++;
    else if (w === 'know' && words[i - 1] === 'you' && words[i + 1] !== 'what' && words[i + 1] !== 'how') n++;
    else if (w === 'like' && i > 0 && LIKE_LEADS.has(words[i - 1])) n++;
  }
  return n;
}

export function countRepairs(words: string[]): number {
  let n = 0;
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    // "I I went" (single repeated word, ignoring fillers which are counted elsewhere)
    if (w === words[i - 1] && !FILLER_WORDS.has(w) && w !== 'like') n++;
    // "I went I went" (repeated pair)
    else if (i >= 3 && w === words[i - 2] && words[i - 1] === words[i - 3] && words[i - 1] !== words[i - 2]) n++;
    // explicit restarts
    else if (w === 'mean' && words[i - 1] === 'i') n++;
    else if (w === 'wait' && words[i - 1] === 'no') n++;
    else if (w === 'sorry' && i < words.length - 1) n++;
  }
  return n;
}

const ASK_BACK = [
  /\?/,
  /\b(how|what) about (you|yours|yourself)\b/,
  /\band (you|yours|yourself)\s*$/,
  /\b(do|did|does|have|has|are|were|is|was|would|will|can|could|should) (you|your|it|they|we|there)\b/,
  /\b(what|how|where|when|why|which|who)('s|'re)?\b.*\b(you|your|yours)\b/,
  /\byou\s*$/,
];

export function asksBack(text: string): boolean {
  const t = text.toLowerCase().trim();
  return ASK_BACK.some((re) => re.test(t));
}

/** Moving-average type-token ratio over a 50-word window. */
export function mattr(words: string[], window = 50): number {
  if (words.length === 0) return 0;
  if (words.length <= window) return new Set(words).size / words.length;
  let sum = 0;
  let count = 0;
  for (let i = 0; i + window <= words.length; i++) {
    sum += new Set(words.slice(i, i + window)).size / window;
    count++;
  }
  return sum / count;
}

/** Pauses from word timestamps (seconds), as a speech recogniser such as Deepgram returns them. */
export function pausesFromWords(words: { start: number; end: number }[], minS = 0.25): number[] {
  const out: number[] = [];
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap >= minS) out.push(Math.round(gap * 1000));
  }
  return out;
}

const per100 = (n: number, words: number) => (words === 0 ? 0 : (n / words) * 100);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export function computeKpis(turns: Turn[]): Kpis {
  const spoken = turns.filter((t) => t.user.trim().length > 0);
  const perTurnWords = spoken.map((t) => tokenize(t.user));
  const all = perTurnWords.flat();
  const words = all.length;

  // Only timing measured from the audio counts; typed turns and recogniser estimates do not.
  const measured = spoken.filter((t) => !t.typed && t.timing !== 'recognizer' && t.timing !== 'typed');
  const latencies = measured.map((t) => t.latencyMs).filter((x): x is number => x != null);
  const voiced = measured.filter((t) => t.durationMs > 0);
  // Fillers need a transcript that keeps them. Old turns (no source) are counted as before.
  const fillerTurns = spoken.filter((t) => t.transcript === 'whisper' || t.transcript === undefined);
  const fillerWords = fillerTurns.flatMap((t) => tokenize(t.user));
  const voicedWords = voiced.reduce((n, t) => n + tokenize(t.user).length, 0);
  const voicedMs = voiced.reduce((n, t) => n + t.durationMs, 0);
  const pauses = voiced.flatMap((t) => t.pausesMs);
  const askable = spoken.filter((t) => t.askBackNatural !== false);

  return {
    words,
    turns: spoken.length,
    latencyS: latencies.length ? round(mean(latencies) / 1000, 2) : null,
    longSilencesPerMin: voicedMs > 0 ? round(pauses.filter((p) => p > 2000).length / (voicedMs / 60000), 1) : null,
    pausesPer100: voicedWords > 0 ? round(per100(pauses.length, voicedWords)) : null,
    meanPauseS: voicedWords > 0 ? round(mean(pauses) / 1000, 2) : null,
    fillersPer100: fillerWords.length ? round(per100(countFillers(fillerWords), fillerWords.length)) : null,
    speechRateWpm: voicedMs >= 1500 ? Math.round(voicedWords / (voicedMs / 60000)) : null,
    repairsPer100: round(per100(countRepairs(all), words)),
    askBackRate: askable.length ? round(askable.filter((t) => asksBack(t.user)).length / askable.length, 2) : null,
    wordsPerTurn: spoken.length ? round(words / spoken.length) : 0,
    oneWordTurns: perTurnWords.filter((w) => w.length <= 1).length,
    mattr: round(mattr(all), 2),
  };
}

/** 100 at or under the target, falling in a straight line to 0 at `worst`. */
export function lowerIsBetter(v: number, target: number, worst: number): number {
  if (v <= target) return 100;
  if (v >= worst) return 0;
  return Math.round(((worst - v) / (worst - target)) * 100);
}

function avg(xs: (number | null)[]): number | null {
  const ok = xs.filter((x): x is number => x != null);
  return ok.length ? Math.round(mean(ok)) : null;
}

/** felt = the user's own 1 to 5 rating. */
export function scoreGroups(k: Kpis, felt: number | null): GroupScores {
  if (k.words === 0) return { responsiveness: null, breakdown: null, repair: null, interaction: null, felt: felt == null ? null : Math.round(((felt - 1) / 4) * 100) };
  const latency = k.latencyS == null ? null : lowerIsBetter(k.latencyS, TARGETS.latencyS, 2.5);
  const silences = k.longSilencesPerMin == null ? null : lowerIsBetter(k.longSilencesPerMin, TARGETS.longSilencesPerMin, 4);
  const responsiveness =
    latency != null && silences != null ? Math.round(latency * 0.7 + silences * 0.3) : (latency ?? silences);

  const breakdown = avg([
    k.pausesPer100 == null ? null : lowerIsBetter(k.pausesPer100, TARGETS.pausesPer100, 15),
    k.meanPauseS == null || k.pausesPer100 === 0 ? null : lowerIsBetter(k.meanPauseS, TARGETS.meanPauseS, 1.5),
    k.fillersPer100 == null ? null : lowerIsBetter(k.fillersPer100, TARGETS.fillersPer100, 12),
  ]);

  const [lo, hi] = TARGETS.wordsPerTurn;
  const length =
    k.wordsPerTurn < lo ? Math.round((k.wordsPerTurn / lo) * 100) : k.wordsPerTurn > hi ? Math.max(0, Math.round(100 - (k.wordsPerTurn - hi) * 2.5)) : 100;
  const askBack = k.askBackRate == null ? null : Math.min(100, Math.round((k.askBackRate / TARGETS.askBackRate) * 100));

  return {
    responsiveness,
    breakdown,
    repair: lowerIsBetter(k.repairsPer100, TARGETS.repairsPer100, 15),
    interaction: avg([askBack, length]),
    felt: felt == null ? null : Math.round(((felt - 1) / 4) * 100),
  };
}

/**
 * Confidence Index = 25% responsiveness + 25% breakdown fluency + 15% repair
 * fluency + 15% interaction moves + 20% felt confidence. Parts that could not
 * be measured are left out and the rest re-weighted.
 */
export function confidenceIndex(g: GroupScores): number | null {
  let total = 0;
  let weight = 0;
  (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).forEach((key) => {
    const v = g[key];
    if (v != null) {
      total += v * WEIGHTS[key];
      weight += WEIGHTS[key];
    }
  });
  return weight === 0 ? null : Math.round(total / weight);
}

/** Highest level whose tasks were handled inside the target bands, never above Level 4. */
export function placeLevel(ci: number | null, cafeLatencyS: number | null): number {
  if (ci == null) return 1;
  if (cafeLatencyS != null && cafeLatencyS > 2.5) return 1;
  if (ci < 45) return 1;
  if (ci < 62) return 2;
  if (ci < 78) return 3;
  return 4;
}
