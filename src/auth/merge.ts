// Merges progress from this device with progress saved in the account, so
// nothing is lost when someone signs in on a second device or after practising
// as a guest. Pure functions, covered by tests.

export const SYNC_KEYS = [
  'consent',
  'onboarded',
  'profile',
  'voice',
  'mode',
  'noise',
  'captions',
  'avatar',
  'theme',
  'reminder',
  'placement',
  'baselineId',
  'xp',
  'done',
  'missions',
  'missionSnooze',
  'days',
  'freezes',
  'sessions',
  'phrases',
  'badges',
  'askBacks',
  'accentPractice',
  'accentLog',
] as const;

export type SyncData = Partial<Record<(typeof SYNC_KEYS)[number], any>>;

const byKey = <T,>(a: T[] = [], b: T[] = [], key: (x: T) => string, prefer: (x: T, y: T) => T = (x) => x) => {
  const m = new Map<string, T>();
  for (const x of b) m.set(key(x), x);
  for (const x of a) {
    const k = key(x);
    const y = m.get(k);
    m.set(k, y ? prefer(x, y) : x);
  }
  return [...m.values()];
};

const minMerge = (a: Record<string, number> = {}, b: Record<string, number> = {}) => {
  const out = { ...b };
  for (const k of Object.keys(a)) out[k] = out[k] ? Math.min(out[k], a[k]) : a[k];
  return out;
};

export function mergeState(local: SyncData, remote: SyncData | null): SyncData {
  if (!remote) return local;
  // A device that was never set up takes the account's settings as they are.
  const base = local.onboarded ? local : remote;
  const other = local.onboarded ? remote : local;
  const missions: Record<string, 'todo' | 'done'> = { ...(other.missions ?? {}) };
  for (const [k, v] of Object.entries(base.missions ?? {})) missions[k] = missions[k] === 'done' || v === 'done' ? 'done' : (v as any);
  const sessions = byKey(local.sessions, remote.sessions, (s: any) => s.id).sort((x: any, y: any) => x.at - y.at);
  return {
    ...other,
    ...base,
    onboarded: !!(local.onboarded || remote.onboarded),
    consent: !!(local.consent || remote.consent),
    xp: Math.max(local.xp ?? 0, remote.xp ?? 0),
    placement: base.placement ?? other.placement,
    baselineId: base.baselineId ?? other.baselineId ?? null,
    done: minMerge(local.done, remote.done),
    badges: minMerge(local.badges, remote.badges),
    missions,
    missionSnooze: { ...(other.missionSnooze ?? {}), ...(base.missionSnooze ?? {}) },
    days: [...new Set([...(local.days ?? []), ...(remote.days ?? [])])].sort(),
    freezes: [...new Set([...(local.freezes ?? []), ...(remote.freezes ?? [])])].sort(),
    sessions,
    phrases: byKey(local.phrases, remote.phrases, (p: any) => p.text, (x: any, y: any) => (x.step >= y.step ? x : y)),
    askBacks: Math.max(local.askBacks ?? 0, remote.askBacks ?? 0),
    accentLog: byKey(local.accentLog, remote.accentLog, (x: any) => `${x.at}`).sort((x: any, y: any) => x.at - y.at).slice(-200),
  };
}
