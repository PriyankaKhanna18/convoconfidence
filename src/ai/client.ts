import { create } from 'zustand';
import { cleanLine, firstJson } from './sanitize';

// The browser never talks to an AI provider directly: every call goes through
// the app's own server (/api/chat), which holds the keys and picks a provider.

export type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

/** What the server can do. Filled in once at start-up. */
export const useServerAi = create<{ ready: boolean; transcribe: boolean; checked: boolean }>(() => ({ ready: false, transcribe: false, checked: false }));

export async function probeServerAi() {
  try {
    const res = await fetch('/api/chat');
    const d = res.ok ? await res.json() : null;
    useServerAi.setState({ ready: !!d?.ready, transcribe: !!d?.transcribe, checked: true });
  } catch {
    useServerAi.setState({ ready: false, transcribe: false, checked: true });
  }
}

export const aiReady = () => useServerAi.getState().ready;
export const useAiReady = () => useServerAi((s) => s.ready);

export class AiError extends Error {}

/** One chat call through the server. Throws AiError on any failure. */
export async function chat(messages: Msg[], opts: { maxTokens?: number; temperature?: number; json?: boolean; timeoutMs?: number } = {}): Promise<string> {
  if (!aiReady()) throw new AiError('AI is not available.');
  const timeoutMs = opts.timeoutMs ?? 9000;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs + 1500);
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, maxTokens: opts.maxTokens ?? 200, temperature: opts.temperature ?? 0.6, json: !!opts.json, timeoutMs }),
    });
    if (!res.ok) throw new AiError(`AI error ${res.status}`);
    const d = await res.json();
    const text = String(d?.text ?? '').trim();
    if (!text) throw new AiError('Empty reply.');
    return text;
  } catch (e) {
    throw e instanceof AiError ? e : new AiError('Could not reach the AI coach.');
  } finally {
    clearTimeout(timer);
  }
}

/** A chat call that must return a JSON object. */
export async function chatJson<T = any>(messages: Msg[], opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}): Promise<T> {
  const raw = await chat(messages, { ...opts, json: true });
  const parsed = firstJson(raw);
  if (!parsed || typeof parsed !== 'object') throw new AiError('Unusable reply.');
  return parsed as T;
}

export { cleanLine };

/** Sends one recorded turn to the server for a transcript with word timestamps. */
export async function transcribeTurn(blob: Blob): Promise<{ text: string; words: { word: string; start: number; end: number }[] } | null> {
  if (!useServerAi.getState().transcribe || !blob.size) return null;
  try {
    const res = await fetch('/api/transcribe', { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob });
    if (!res.ok) return null;
    const d = await res.json();
    return typeof d?.text === 'string' ? d : null;
  } catch {
    return null;
  }
}
