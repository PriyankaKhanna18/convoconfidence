import { tokenize } from '@/kpi/compute';

// Accent practice, measured honestly: we compare the phrase the learner meant to
// say with what a speech recogniser trained on American English understood.
// A word it missed is a word an American listener might also miss.

export type WordMark = { word: string; heard: boolean };

const norm = (w: string) =>
  w
    .replace(/'s$/, '')
    .replace(/^(gonna)$/, 'going')
    .replace(/^(wanna)$/, 'want');

/** Marks each target word as heard or missed, using a longest-common-subsequence alignment. */
export function alignWords(target: string, heard: string): { marks: WordMark[]; score: number } {
  const a = tokenize(target);
  const b = tokenize(heard).map(norm);
  const an = a.map(norm);
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = an[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const marks: WordMark[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length) {
    if (j < b.length && an[i] === b[j]) {
      marks.push({ word: a[i], heard: true });
      i++;
      j++;
    } else if (j < b.length && dp[i][j + 1] >= dp[i + 1][j]) j++;
    else {
      marks.push({ word: a[i], heard: false });
      i++;
    }
  }
  const score = a.length ? Math.round((marks.filter((m) => m.heard).length / a.length) * 100) : 0;
  return { marks, score };
}

export type SoundTip = { id: string; title: string; tip: string; example: string };

const FEATURES: { id: string; test: (w: string) => boolean; tip: SoundTip }[] = [
  {
    id: 'flap',
    test: (w) => /[aeiouy]tt?(er|y|le|ing|ed|ow|a)$/.test(w) || /^(water|better|butter|city|pretty|little|getting|matter|later|party|thirty|forty|item)$/.test(w),
    tip: { id: 'flap', title: 'The soft American T', tip: 'Between vowels, Americans say T as a quick, light D: "water" sounds like "wah-der".', example: 'water, better, city, a little bit' },
  },
  {
    id: 'th',
    test: (w) => w.includes('th'),
    tip: { id: 'th', title: 'TH', tip: 'Put the tip of your tongue lightly between your teeth and blow air. "Three" is not "tree", and "this" is not "dis".', example: 'three, think, this, thanks' },
  },
  {
    id: 'r',
    test: (w) => /r/.test(w) && /[aeiou]r($|[^aeiou])/.test(w),
    tip: { id: 'r', title: 'The American R', tip: 'Americans pronounce R after a vowel. Curl your tongue back a little and do not drop it: "car", "first", "order".', example: 'order, first, car, sure' },
  },
  {
    id: 'vw',
    test: (w) => /^v|v/.test(w) || /^w/.test(w),
    tip: { id: 'vw', title: 'V and W', tip: 'For V, touch your top teeth to your bottom lip and buzz. For W, round your lips with no teeth: "very well".', example: 'very, well, voice, want' },
  },
  {
    id: 'ed',
    test: (w) => /[a-z]{2,}ed$/.test(w),
    tip: { id: 'ed', title: '-ED endings', tip: '-ed sounds like T after "k, p, s, sh, ch, f" (walked = walkt), like D after most others (called), and "id" only after T or D (wanted).', example: 'walked, called, wanted' },
  },
  {
    id: 'ih',
    test: (w) => /^(ship|sheep|live|leave|sit|seat|it|eat|this|these|will|feel|fill|bit|beat)$/.test(w),
    tip: { id: 'ih', title: 'Short I vs long EE', tip: 'Short "i" is relaxed and quick (sit, ship). Long "ee" is longer with a smile (seat, sheep). Mixing them changes the word.', example: 'sit / seat, live / leave' },
  },
];

const REDUCTIONS: { re: RegExp; tip: SoundTip }[] = [
  { re: /\bgoing to\b/i, tip: { id: 'gonna', title: 'Going to → "gonna"', tip: 'In casual speech, "going to" before a verb usually sounds like "gonna".', example: "I'm gonna grab a coffee." } },
  { re: /\bwant to\b/i, tip: { id: 'wanna', title: 'Want to → "wanna"', tip: '"Want to" usually sounds like "wanna" in everyday speech.', example: 'Do you wanna sit here?' } },
  { re: /\bcan i\b/i, tip: { id: 'can', title: 'Unstressed "can"', tip: 'In a question, "can" is quick and soft, like "c\'n": "C\'n I get a latte?" Stress the important word instead.', example: 'Can I get a medium latte?' } },
  { re: /\b(get a|got a|what a|out of)\b/i, tip: { id: 'link', title: 'Linking words', tip: 'Americans join words together: "get a" sounds like "geda", "out of" like "outta".', example: 'Can I get a water?' } },
];

/** Tips for the sounds in a phrase, missed words first. */
export function soundTips(target: string, missed: string[]): SoundTip[] {
  const out: SoundTip[] = [];
  const add = (t: SoundTip) => !out.some((x) => x.id === t.id) && out.push(t);
  for (const w of missed) for (const f of FEATURES) if (f.test(w)) add(f.tip);
  for (const r of REDUCTIONS) if (r.re.test(target)) add(r.tip);
  for (const w of tokenize(target)) for (const f of FEATURES) if (f.test(w)) add(f.tip);
  return out.slice(0, 3);
}

/** Phrases packed with common American English sounds, for when no lesson is chosen. */
export const STARTER_PHRASES = [
  'Can I get a bottle of water, please?',
  "I'm going to grab a little coffee before class.",
  'I think thirty-three is the right number.',
  'Do you want to order first?',
  'It was very nice to meet you as well.',
  'I walked to the store and picked up some butter.',
];
