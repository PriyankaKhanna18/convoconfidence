import type { Accent } from '@/theme/tokens';
import { GroupScores, Kpis, TARGETS } from './compute';

export type GroupKey = keyof GroupScores;

export const GROUPS: { key: GroupKey; label: string; color: Accent }[] = [
  { key: 'responsiveness', label: 'Responsiveness', color: 'brand' },
  { key: 'breakdown', label: 'Breakdown fluency', color: 'grape' },
  { key: 'repair', label: 'Repair fluency', color: 'mint' },
  { key: 'interaction', label: 'Interaction moves', color: 'sky' },
  { key: 'felt', label: 'Felt confidence', color: 'lemon' },
];

const pct = (x: number) => `${Math.round(x * 100)}%`;

function strengthLine(key: GroupKey, k: Kpis): string {
  switch (key) {
    case 'responsiveness':
      return k.latencyS != null ? `Quick to reply (${k.latencyS.toFixed(1)} s)` : 'Quick to reply';
    case 'breakdown':
      return (k.fillersPer100 ?? 0) <= TARGETS.fillersPer100 ? 'Few filler words' : 'Clear, steady pace';
    case 'repair':
      return 'Few restarts or corrections';
    case 'interaction':
      return k.askBackRate != null && k.askBackRate >= 0.5 ? `Asks the question back (${pct(k.askBackRate)})` : 'Full, detailed answers';
    default:
      return 'You feel ready to speak';
  }
}

function focusLine(key: GroupKey, k: Kpis): string {
  switch (key) {
    case 'responsiveness':
      return k.latencyS != null ? `Start replies faster (${k.latencyS.toFixed(1)} s)` : 'Start replies faster';
    case 'breakdown':
      return (k.fillersPer100 ?? 0) > TARGETS.fillersPer100 ? `Fewer filler words (${k.fillersPer100} per 100)` : 'Shorter pauses mid-sentence';
    case 'repair':
      return `Fewer restarts (${k.repairsPer100} per 100 words)`;
    case 'interaction':
      return k.askBackRate != null && k.askBackRate < 0.5
        ? `Ask the question back (${pct(k.askBackRate)} of the time)`
        : `Say a little more (${k.wordsPerTurn} words per turn)`;
    default:
      return 'Build how confident you feel';
  }
}

function ranked(g: GroupScores) {
  return GROUPS.map((x) => ({ key: x.key, score: g[x.key] })).filter((x): x is { key: GroupKey; score: number } => x.score != null);
}

export function strengths(g: GroupScores, k: Kpis): string[] {
  return ranked(g).sort((a, b) => b.score - a.score).slice(0, 2).map((x) => strengthLine(x.key, k));
}

export function focusAreas(g: GroupScores, k: Kpis): string[] {
  return ranked(g).sort((a, b) => a.score - b.score).slice(0, 2).map((x) => focusLine(x.key, k));
}

export function pathAdvice(g: GroupScores, levelName: string, level: number): string {
  const weakest = ranked(g).sort((a, b) => a.score - b.score)[0]?.key;
  const drill =
    weakest === 'responsiveness'
      ? 'quick-fire drills to speed up your replies'
      : weakest === 'interaction'
        ? 'drills on answering, adding a detail and asking back'
        : weakest === 'breakdown'
          ? 'short phrase drills to smooth out pauses and fillers'
          : weakest === 'repair'
            ? 'phrase drills so sentences come out in one go'
            : 'short, easy wins to build confidence';
  return `Your path starts with ${drill}, then Level ${level} lessons in ${levelName}.`;
}

/** One thing done well and one thing to try, worked out from the numbers. */
export function debriefNotes(g: GroupScores, k: Kpis, example?: string) {
  const order = ranked(g).filter((x) => x.key !== 'felt');
  const best = [...order].sort((a, b) => b.score - a.score)[0]?.key;
  const worst = [...order].sort((a, b) => a.score - b.score)[0]?.key;
  const well: Record<string, string> = {
    responsiveness: `you answered quickly, in about ${k.latencyS?.toFixed(1) ?? '1'} seconds. That keeps the rhythm of a real chat.`,
    breakdown: 'your speech flowed, with few fillers or long pauses.',
    repair: 'you said your sentences in one go, without restarting.',
    interaction:
      k.askBackRate != null && k.askBackRate >= 0.5
        ? 'you returned the question, which gives the other person a turn and keeps things going.'
        : `you gave full answers (about ${k.wordsPerTurn} words a turn), which gives the other person something to pick up.`,
  };
  const next: Record<string, string> = {
    responsiveness: `you took about ${k.latencyS?.toFixed(1) ?? '2'} seconds to start. A quick opener like "Oh, nice!" buys time while you think.`,
    breakdown: (k.fillersPer100 ?? 0) > TARGETS.fillersPer100 ? `fillers came up ${k.fillersPer100} times per 100 words. A short silent pause sounds more confident than "um".` : 'some pauses landed mid-sentence. Try finishing the phrase, then pausing.',
    repair: 'you restarted a few sentences. Slow down the first three words and the rest follows.',
    interaction:
      k.askBackRate != null && k.askBackRate < 0.5
        ? `you asked back ${pct(k.askBackRate)} of the time. ${example ? `Try "${example}"` : 'End your answer with "How about you?"'}`
        : `your answers were short (about ${k.wordsPerTurn} words). Add one small detail after your answer.`,
  };
  return {
    well: best ? well[best] : 'you showed up and spoke. That is the hardest part.',
    next: worst && worst !== best ? next[worst] : 'try the bold phrasing below next time.',
  };
}
