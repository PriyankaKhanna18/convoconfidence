import { findLesson, LEVELS, lessonsOf } from '@/content';
import type { Accent } from '@/theme/tokens';

export const XP = { lesson: 10, boss: 25, mission: 40, review: 5 };
export const REVIEW_DAYS = [1, 3, 7, 14];
export const DAY = 24 * 60 * 60 * 1000;

export const dayKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Monday of the week containing t, as a day key. */
export const weekKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
};

/** Consecutive active days ending today (or yesterday), counting frozen days as kept. */
export function streakOf(days: string[], freezes: string[], now = Date.now()): number {
  const kept = new Set([...days, ...freezes]);
  let t = now;
  if (!kept.has(dayKey(t))) t -= DAY;
  let n = 0;
  while (kept.has(dayKey(t))) {
    if (days.includes(dayKey(t))) n++;
    t -= DAY;
  }
  return n;
}

export function currentLevel(placement: number, done: Record<string, number>): number {
  let level = Math.max(1, placement);
  while (level < 6 && done[`${level}-boss`]) level++;
  return level;
}

export function levelProgress(level: number, done: Record<string, number>) {
  const all = lessonsOf(LEVELS[level - 1]);
  const finished = all.filter((l) => done[l.id]).length;
  return { finished, total: all.length, fraction: finished / all.length };
}

/** The next lesson to do in the current level (the boss once every unit is finished). */
export function nextLesson(level: number, done: Record<string, number>) {
  const all = lessonsOf(LEVELS[level - 1]);
  return all.find((l) => !done[l.id]) ?? all[all.length - 1];
}

export type BadgeDef = { id: string; label: string; how: string; color: Accent };
export const BADGES: BadgeDef[] = [
  { id: 'first_words', label: 'First Words', how: 'Finish your first role-play', color: 'brand' },
  { id: 'coffee_pro', label: 'Coffee Pro', how: 'Complete 5 café missions', color: 'mint' },
  { id: 'question_returner', label: 'Question Returner', how: 'Ask the question back 20 times', color: 'sky' },
  { id: 'brave_caller', label: 'Brave Caller', how: 'Complete your first phone mission', color: 'lemon' },
  { id: 'fast_responder', label: 'Fast Responder', how: 'Reply in under 1 second across a full session', color: 'grape' },
  { id: 'comeback', label: 'Comeback', how: 'Come back after a week away', color: 'brand' },
];

export const WARDROBE_TOTAL = 18;

/** Items the avatar has unlocked: the starter set, plus rewards for levels and badges. */
export function wardrobeCount(level: number, badges: Record<string, number>): number {
  return 5 + (level >= 3 ? 1 : 0) + (level >= 5 ? 1 : 0) + (badges.brave_caller ? 1 : 0) + Math.max(0, level - 1);
}

export const missionKind = (lessonId: string) => findLesson(lessonId)?.lesson.mission.kind;
