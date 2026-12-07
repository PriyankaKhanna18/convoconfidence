import { createClient, Session as AuthSession, SupabaseClient } from '@supabase/supabase-js';
import { useApp } from '@/store/useApp';
import { mergeState, SYNC_KEYS, SyncData } from './merge';

// Accounts and cloud sync with Supabase. The URL and anon key are public by
// design (row-level security protects the data); they are inlined at build time
// from EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.

const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const isBrowser = typeof window !== 'undefined';

export const authConfigured = () => !!URL_ && !!ANON;

let client: SupabaseClient | undefined;
export function supabase(): SupabaseClient | undefined {
  if (!authConfigured() || !isBrowser) return undefined;
  return (client ??= createClient(URL_, ANON, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'convoconfidence-auth' },
  }));
}

export class AuthError extends Error {}

const friendly = (e: any) => {
  const m = String(e?.message ?? e ?? '');
  if (/rate|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/expired|invalid/i.test(m)) return 'That code is wrong or has expired. Check it, or send a new one.';
  if (/network|fetch/i.test(m)) return 'Could not reach the sign-in service. Check your connection.';
  return 'Sign-in did not work. Please try again.';
};

/** Emails a 6-digit code. New addresses get an account automatically. */
export async function sendEmailCode(email: string) {
  const sb = supabase();
  if (!sb) throw new AuthError('Sign-in is not set up yet.');
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw new AuthError(friendly(error));
}

export async function verifyEmailCode(email: string, code: string) {
  const sb = supabase();
  if (!sb) throw new AuthError('Sign-in is not set up yet.');
  const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error || !data.session) throw new AuthError(friendly(error));
  await onSignedIn(data.session);
}

/** Sends the browser to Google; it comes back to /auth/callback. */
export async function signInWithGoogle() {
  const sb = supabase();
  if (!sb) throw new AuthError('Sign-in is not set up yet.');
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
  if (error) throw new AuthError(friendly(error));
}

export function continueAsGuest() {
  useApp.getState().set({ signedIn: true, guest: true, userId: '', email: '' });
}

/** Signing out of an account clears this device; a guest keeps their local data. */
export async function signOut() {
  const s = useApp.getState();
  stopSync();
  if (!s.guest) {
    await supabase()?.auth.signOut().catch(() => {});
    s.deleteAll();
  } else s.set({ signedIn: false });
}

/** Deletes the account on the server (and its data), then this device's copy. */
export async function deleteAccount() {
  const s = useApp.getState();
  const sb = supabase();
  if (!s.guest && sb) {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (token) await fetch('/api/account', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    await sb.auth.signOut().catch(() => {});
  }
  stopSync();
  s.deleteAll();
}

// ---- Sync ----

const TABLE = 'user_state';
let unsub: (() => void) | undefined;
let timer: any;
let pushing = false;

function pick(): SyncData {
  const s = useApp.getState() as any;
  const out: any = {};
  for (const k of SYNC_KEYS) out[k] = s[k];
  return out;
}

async function push() {
  const sb = supabase();
  const s = useApp.getState();
  if (!sb || !s.userId || pushing) return;
  pushing = true;
  try {
    await sb.from(TABLE).upsert({ user_id: s.userId, data: pick(), updated_at: new Date().toISOString() });
  } catch {
    // Offline: the next change will try again.
  } finally {
    pushing = false;
  }
}

function startSync() {
  stopSync();
  unsub = useApp.subscribe((now, before) => {
    if (!now.userId || now === before) return;
    clearTimeout(timer);
    timer = setTimeout(push, 2000);
  });
}

function stopSync() {
  unsub?.();
  unsub = undefined;
  clearTimeout(timer);
}

/** After sign-in: pull the account's saved progress, merge it with this device, and keep them in sync. */
export async function onSignedIn(session: AuthSession) {
  const sb = supabase();
  if (!sb) return;
  const user = session.user;
  const local = useApp.getState();
  // Another account's data on this device must not leak into this one.
  if (local.userId && local.userId !== user.id) local.deleteAll();
  let remote: SyncData | null = null;
  try {
    const { data } = await sb.from(TABLE).select('data').eq('user_id', user.id).maybeSingle();
    remote = (data?.data as SyncData) ?? null;
  } catch {
    remote = null;
  }
  const merged = mergeState(pick(), remote);
  useApp.getState().set({ ...(merged as any), signedIn: true, guest: false, userId: user.id, email: user.email ?? '' });
  await push();
  startSync();
}

/** On app start: restore a saved session (or finish an OAuth redirect). */
export async function restoreSession() {
  const sb = supabase();
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  if (data.session) await onSignedIn(data.session);
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session && session.user.id !== useApp.getState().userId) onSignedIn(session);
    if (event === 'SIGNED_OUT') stopSync();
  });
}
