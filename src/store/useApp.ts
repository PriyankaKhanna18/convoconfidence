import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { findLesson, Noise } from '@/content';
import { asksBack, computeKpis, confidenceIndex, GroupScores, Kpis, scoreGroups, Turn } from '@/kpi/compute';
import { DAY, dayKey, missionKind, REVIEW_DAYS, weekKey, XP } from '@/game/rules';

export type Session = {
  id: string;
  at: number;
  kind: 'diagnostic' | 'lesson' | 'boss' | 'free' | 'practice';
  title: string;
  lessonId?: string;
  turns: Turn[];
  kpis: Kpis;
  groups: GroupScores;
  ci: number | null;
  felt: number | null;
  best?: string;
  /** Feedback wording written by the AI coach. The numbers behind it are still computed in code. */
  notes?: { well: string; next: string };
  /** A lesson the coach recommended at the end of a chat. */
  recommended?: string;
};

export type AccentTry = { at: number; phrase: string; heard: string; score: number };

export type Phrase = { text: string; lessonId: string; due: number; step: number };

export type Profile = {
  name: string;
  age: string;
  role: 'Student' | 'Working professional';
  field: string;
  language: string;
  country: string;
  years: string;
  hard: string[];
};

export type Avatar = { skin: string; hair: 'Short' | 'Curly' | 'Long' | 'Buzz'; outfit: string; acc: 'None' | 'Glasses' | 'Cap' | 'Headphones' };

type Data = {
  signedIn: boolean;
  email: string;
  consent: boolean;
  onboarded: boolean;
  profile: Profile;
  voice: 'Female voice' | 'Male voice';
  mode: 'Hands-free' | 'Push-to-talk';
  noise: Noise;
  captions: boolean;
  avatar: Avatar;
  theme: 'Light' | 'Dark' | 'System';
  reminder: string;
  /** Day key the learner asked to be nudged on ("Remind me tomorrow"). */
  remindDay: string;
  placement: number;
  baselineId: string | null;
  xp: number;
  done: Record<string, number>;
  missions: Record<string, 'todo' | 'done'>;
  days: string[];
  freezes: string[];
  sessions: Session[];
  phrases: Phrase[];
  badges: Record<string, number>;
  askBacks: number;
  /** Day key until which a mission reminder is snoozed ("Not yet"). */
  missionSnooze: Record<string, string>;
  /** Optional American accent practice. */
  accentPractice: boolean;
  accentLog: AccentTry[];
  /** Signed-in account id (Supabase), or '' for a guest on this device. */
  userId: string;
  guest: boolean;
};

type Actions = {
  set: (patch: Partial<Data>) => void;
  setProfile: (patch: Partial<Profile>) => void;
  setAvatar: (patch: Partial<Avatar>) => void;
  /** Scores a finished conversation in code, stores it and returns it. */
  addSession: (input: { kind: Session['kind']; title: string; lessonId?: string; turns: Turn[]; felt: number | null; recommended?: string }) => Session;
  setFelt: (sessionId: string, felt: number) => void;
  setNotes: (sessionId: string, notes: { well: string; next: string }) => void;
  completeLesson: (lessonId: string) => { xp: number; first: boolean };
  completeMission: (lessonId: string) => { leveledUp: boolean };
  snoozeMission: (lessonId: string) => void;
  addAccentTry: (t: AccentTry) => void;
  reviewPhrase: (text: string, remembered: boolean) => void;
  finishReview: () => void;
  touchStreak: () => void;
  deleteAll: () => void;
};

const initial: Data = {
  signedIn: false,
  email: '',
  consent: false,
  onboarded: false,
  profile: { name: '', age: '18–24', role: 'Student', field: '', language: '', country: '', years: '', hard: [] },
  voice: 'Female voice',
  mode: 'Hands-free',
  noise: 'medium',
  captions: true,
  avatar: { skin: '#C68A62', hair: 'Long', outfit: '#FF5A36', acc: 'Glasses' },
  theme: 'Light',
  reminder: '7:30 PM',
  remindDay: '',
  placement: 1,
  baselineId: null,
  xp: 0,
  done: {},
  missions: {},
  days: [],
  freezes: [],
  sessions: [],
  phrases: [],
  badges: {},
  askBacks: 0,
  missionSnooze: {},
  accentPractice: false,
  accentLog: [],
  userId: '',
  guest: false,
};

const voiced = (k: Kpis) => k.latencyS != null || k.pausesPer100 != null;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function markDay(days: string[]): string[] {
  const today = dayKey();
  return days.includes(today) ? days : [...days, today];
}

export const useApp = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...initial,
      set: (patch) => set(patch),
      setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      setAvatar: (patch) => set((s) => ({ avatar: { ...s.avatar, ...patch } })),

      addSession: ({ kind, title, lessonId, turns, felt, recommended }) => {
        const s = get();
        const kpis = computeKpis(turns);
        const groups = scoreGroups(kpis, felt);
        // The index needs measured speech; a typed-only session has none, so it gets no index.
        const session: Session = { id: uid(), at: Date.now(), kind, title, lessonId, turns, kpis, groups, ci: voiced(kpis) ? confidenceIndex(groups) : null, felt, recommended };

        // Personal best: compare with the user's own record, never with other people.
        const earlier = s.sessions.map((x) => x.kpis.latencyS).filter((x): x is number => x != null);
        if (kpis.latencyS != null && earlier.length > 0 && kpis.latencyS < Math.min(...earlier)) {
          session.best = `Personal best: fastest reply yet, ${kpis.latencyS.toFixed(1)} s`;
        }

        const badges = { ...s.badges };
        const now = Date.now();
        const last = s.sessions[s.sessions.length - 1];
        if ((kind === 'lesson' || kind === 'boss' || kind === 'practice') && !badges.first_words) badges.first_words = now;
        if (last && now - last.at >= 7 * DAY && !badges.comeback) badges.comeback = now;
        if (kpis.latencyS != null && kpis.latencyS < 1 && kpis.turns >= 3 && !badges.fast_responder) badges.fast_responder = now;
        const askBacks = s.askBacks + turns.filter((t) => t.askBackNatural !== false && asksBack(t.user)).length;
        if (askBacks >= 20 && !badges.question_returner) badges.question_returner = now;

        set({
          sessions: [...s.sessions, session],
          days: markDay(s.days),
          badges,
          askBacks,
          baselineId: kind === 'diagnostic' ? session.id : s.baselineId,
        });
        return session;
      },

      setFelt: (sessionId, felt) =>
        set((s) => ({
          sessions: s.sessions.map((x) => {
            if (x.id !== sessionId) return x;
            const groups = scoreGroups(x.kpis, felt);
            return { ...x, felt, groups, ci: voiced(x.kpis) ? confidenceIndex(groups) : null };
          }),
        })),

      setNotes: (sessionId, notes) => set((s) => ({ sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, notes } : x)) })),

      completeLesson: (lessonId) => {
        const s = get();
        const ref = findLesson(lessonId);
        const first = !s.done[lessonId];
        const xp = first ? (ref?.isBoss ? XP.boss : XP.lesson) : 0;
        const known = new Set(s.phrases.map((p) => p.text));
        const fresh: Phrase[] = (ref?.lesson.phrases ?? [])
          .filter((text) => !known.has(text))
          .map((text) => ({ text, lessonId, due: Date.now() + REVIEW_DAYS[0] * DAY, step: 0 }));
        set({
          done: first ? { ...s.done, [lessonId]: Date.now() } : s.done,
          xp: s.xp + xp,
          phrases: [...s.phrases, ...fresh],
          missions: s.missions[lessonId] ? s.missions : { ...s.missions, [lessonId]: 'todo' },
          days: markDay(s.days),
        });
        return { xp, first };
      },

      completeMission: (lessonId) => {
        const s = get();
        if (s.missions[lessonId] === 'done') return { leveledUp: false };
        const missions = { ...s.missions, [lessonId]: 'done' as const };
        const badges = { ...s.badges };
        const doneIds = Object.keys(missions).filter((id) => missions[id] === 'done');
        if (doneIds.filter((id) => missionKind(id) === 'cafe').length >= 5 && !badges.coffee_pro) badges.coffee_pro = Date.now();
        if (missionKind(lessonId) === 'phone' && !badges.brave_caller) badges.brave_caller = Date.now();
        set({ missions, xp: s.xp + XP.mission, badges, days: markDay(s.days) });
        return { leveledUp: !!findLesson(lessonId)?.isBoss };
      },

      snoozeMission: (lessonId) => set((s) => ({ missionSnooze: { ...s.missionSnooze, [lessonId]: dayKey(Date.now() + DAY) } })),

      addAccentTry: (t) => set((s) => ({ accentLog: [...s.accentLog.slice(-199), t], days: markDay(s.days) })),

      reviewPhrase: (text, remembered) =>
        set((s) => ({
          phrases: s.phrases.map((p) => {
            if (p.text !== text) return p;
            const step = remembered ? Math.min(p.step + 1, REVIEW_DAYS.length - 1) : 0;
            return { ...p, step, due: Date.now() + REVIEW_DAYS[step] * DAY };
          }),
        })),

      finishReview: () => set((s) => ({ xp: s.xp + XP.review, days: markDay(s.days) })),

      // One free streak freeze a week: a single missed day does not wipe progress.
      touchStreak: () => {
        const s = get();
        const today = dayKey();
        const yesterday = dayKey(Date.now() - DAY);
        const before = dayKey(Date.now() - 2 * DAY);
        const kept = new Set([...s.days, ...s.freezes]);
        if (kept.has(today) || kept.has(yesterday) || !kept.has(before)) return;
        if (s.freezes.some((f) => weekKey(new Date(f + 'T12:00:00')) === weekKey())) return;
        set({ freezes: [...s.freezes, yesterday] });
      },

      deleteAll: () => set({ ...initial }),
    }),
    {
      name: 'convoconfidence-v1',
      version: 2,
      migrate: (old: any) => {
        const { cohereKey: _drop, ...rest } = old ?? {};
        return { ...initial, ...rest, mode: 'Hands-free' } as any;
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => {
        const { set: _a, setProfile: _b, setAvatar: _c, addSession: _d, setFelt: _e, setNotes: _l, completeLesson: _f, completeMission: _g, snoozeMission: _m, addAccentTry: _n, reviewPhrase: _h, finishReview: _i, touchStreak: _j, deleteAll: _k, ...data } = s;
        return data;
      },
    },
  ),
);

export const freezeLeft = (freezes: string[]) => (freezes.some((f) => weekKey(new Date(f + 'T12:00:00')) === weekKey()) ? 0 : 1);
