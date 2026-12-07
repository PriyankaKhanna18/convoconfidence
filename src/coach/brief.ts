import { findLesson, LEVELS, lessonsOf } from '@/content';
import { currentLevel, DAY, nextLesson } from '@/game/rules';
import { computeKpis, confidenceIndex, GroupScores, Kpis, scoreGroups } from '@/kpi/compute';
import { GroupKey, GROUPS } from '@/kpi/insights';
import type { Session } from '@/store/useApp';

// The coach's memory: what it knows about the learner, and what it recommends
// next. Everything here is computed from stored sessions, never guessed.

export const TIPS: Record<Exclude<GroupKey, 'felt'>, { tip: string; why: string }> = {
  responsiveness: {
    tip: 'Buy a second with a starter: "Good question..." or "Hmm, let me think..." then answer.',
    why: 'Your replies start a little late. A short starter fills the gap naturally while you think.',
  },
  breakdown: {
    tip: 'Finish the phrase, then pause. A silent pause sounds more confident than "um".',
    why: 'Pauses and fillers break up your sentences.',
  },
  repair: {
    tip: 'If you make a mistake, just keep going. Most listeners will not even notice.',
    why: 'You restart sentences often.',
  },
  interaction: {
    tip: 'After you answer, toss it back: "How about you?" It keeps the conversation going.',
    why: 'You answer well but rarely ask a question back.',
  },
};

/** Stretch tips for when nothing is below target. One per day. */
const STRETCH = [
  'Add one small detail to every answer: not just "Good", but "Good, I finally finished my project."',
  'Use the other person\'s name once in a conversation. It sounds warm and confident.',
  'When you agree, add a reason: "Totally, because..." It turns a reply into a conversation.',
  'Try one new phrase from your lessons in a real conversation today.',
  'End a chat on purpose: "Anyway, it was great talking to you!" sounds natural and kind.',
];

export type Brief = {
  level: number;
  levelName: string;
  ci: number | null;
  groups: GroupScores | null;
  kpis: Kpis | null;
  strongest: GroupKey | null;
  weakest: Exclude<GroupKey, 'felt'> | null;
  tip: { tip: string; why: string } | null;
  next: { id: string; title: string; isBoss: boolean };
  focus: { id: string; title: string; reason: string } | null;
  missions: { id: string; title: string; task: string; since: number }[];
  lastNotes?: { well: string; next: string };
  sessionsCount: number;
  daysSinceLast: number | null;
};

type State = {
  sessions: Session[];
  placement: number;
  done: Record<string, number>;
  missions: Record<string, 'todo' | 'done'>;
};

export function buildBrief(s: State): Brief {
  const level = currentLevel(s.placement, s.done);
  const recent = s.sessions.slice(-3);
  const kpis = recent.length ? computeKpis(recent.flatMap((x) => x.turns)) : null;
  const felt = [...s.sessions].reverse().find((x) => x.felt != null)?.felt ?? null;
  const groups = kpis ? scoreGroups(kpis, felt) : null;
  const ranked = groups
    ? GROUPS.map((g) => ({ key: g.key, v: groups[g.key] }))
        .filter((x): x is { key: GroupKey; v: number } => x.v != null)
        .sort((a, b) => a.v - b.v)
    : [];
  // Only call something a weak spot if it is actually below target.
  const weakest = (ranked.find((r) => r.key !== 'felt' && r.v < 80)?.key ?? null) as Brief['weakest'];
  const strongest = ranked.length ? ranked[ranked.length - 1].key : null;

  const nl = nextLesson(level, s.done);
  const nref = findLesson(nl.id)!;

  // A focus lesson that practises the weakest skill, if one fits better than the next lesson.
  let focus: Brief['focus'] = null;
  if (weakest === 'interaction') {
    const pool = LEVELS.slice(0, level).flatMap((l) => lessonsOf(l));
    const pick = pool.find((l) => l.id !== nl.id && (l.roleplay.askBack ?? []).some(Boolean) && !s.done[l.id]) ?? pool.find((l) => l.id !== nl.id && (l.roleplay.askBack ?? []).some(Boolean));
    if (pick) focus = { id: pick.id, title: pick.title, reason: 'It practises asking the question back.' };
  }

  const missions = Object.keys(s.missions)
    .filter((id) => s.missions[id] === 'todo')
    .map((id) => {
      const m = findLesson(id)?.lesson.mission;
      return m ? { id, title: m.title, task: m.task, since: s.done[id] ?? 0 } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  const last = s.sessions[s.sessions.length - 1];
  return {
    level,
    levelName: LEVELS[level - 1].name,
    ci: groups ? confidenceIndex(groups) : null,
    groups,
    kpis,
    strongest,
    weakest,
    tip: weakest ? TIPS[weakest] : groups ? { tip: STRETCH[Math.floor(Date.now() / DAY) % STRETCH.length], why: 'Your recent numbers are on target, so here is a stretch goal.' } : null,
    next: { id: nl.id, title: nl.title, isBoss: nref.isBoss },
    focus,
    missions,
    lastNotes: [...s.sessions].reverse().find((x) => x.notes)?.notes,
    sessionsCount: s.sessions.length,
    daysSinceLast: last ? Math.floor((Date.now() - last.at) / DAY) : null,
  };
}

const groupLabel = (k: GroupKey | null) => GROUPS.find((g) => g.key === k)?.label.toLowerCase() ?? '';

/** The brief as plain facts for the coach's system prompt. */
export function briefForPrompt(b: Brief): string {
  const k = b.kpis;
  return [
    `Level ${b.level} of 6 (${b.levelName}). ${b.sessionsCount} practice sessions so far.`,
    b.daysSinceLast != null && b.daysSinceLast >= 2 ? `Last practice was ${b.daysSinceLast} days ago.` : '',
    k
      ? `Recent measurements: reply time ${k.latencyS != null ? k.latencyS.toFixed(1) + ' s' : 'not measured'} (goal under 1.0), ${k.wordsPerTurn} words per turn (goal 8-40), asked back ${k.askBackRate != null ? Math.round(k.askBackRate * 100) + '%' : 'n/a'} of the time (goal over 50%).`
      : '',
    b.strongest ? `Strongest area: ${groupLabel(b.strongest)}.` : '',
    b.weakest && b.tip ? `Area to work on: ${groupLabel(b.weakest)}. ${b.tip.why} Tip to share: ${b.tip.tip}` : '',
    b.missions.length ? `Open real-world missions (ask how they went): ${b.missions.map((m) => `"${m.title}"`).join('; ')}.` : 'No open missions.',
    b.lastNotes ? `Last feedback given: did well: ${b.lastNotes.well} Try next: ${b.lastNotes.next}` : '',
    `Recommended next lesson: id ${b.next.id}, "${b.next.title}".`,
    b.focus ? `Also good for their weak spot: id ${b.focus.id}, "${b.focus.title}". ${b.focus.reason}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
