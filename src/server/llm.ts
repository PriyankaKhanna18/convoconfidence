import { stripModelArtifacts } from '@/ai/sanitize';
import { secret } from './env';

// One interface over several LLM providers. Tried in order; any error,
// timeout, cut-off or empty reply moves on to the next one.

export type Msg = { role: 'system' | 'user' | 'assistant'; content: string };
export type ChatReq = { messages: Msg[]; maxTokens: number; temperature: number; json: boolean; timeoutMs: number };
export type ChatRes = { text: string; provider: string; ms: number };

type Provider = { name: string; key: () => string; call: (key: string, req: ChatReq, signal: AbortSignal) => Promise<string> };

class Cutoff extends Error {}

/** OpenAI-compatible chat completions (Groq, Gemini's compatibility endpoint). */
function openAiCompatible(url: string, model: string, extra: Record<string, unknown> = {}) {
  return async (key: string, req: ChatReq, signal: AbortSignal) => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: req.messages,
        // Reasoning models spend tokens before answering; leave headroom so the reply isn't cut off.
        max_tokens: extra.reasoning_effort ? req.maxTokens + 200 : req.maxTokens,
        temperature: req.temperature,
        stream: false,
        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
        ...extra,
      }),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const data: any = await res.json();
    const choice = data?.choices?.[0];
    if (choice?.finish_reason === 'length') throw new Cutoff('cut off');
    return String(choice?.message?.content ?? '');
  };
}

/**
 * Cohere v2. command-a-plus requires thinking to be on, and reasoning tokens
 * count against max_tokens, so the budget is small and fixed and max_tokens is
 * raised to leave room for the answer. Only "text" blocks are read.
 */
async function cohere(key: string, req: ChatReq, signal: AbortSignal, retry = true): Promise<string> {
  const res = await fetch('https://api.cohere.com/v2/chat', {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'command-a-plus-05-2026',
      stream: false,
      thinking: { type: 'enabled', token_budget: 64 },
      messages: req.messages,
      max_tokens: req.maxTokens + 160,
      temperature: req.temperature,
      ...(req.json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    // Cohere sometimes answers "no valid response generated"; a second try usually works.
    if (retry && (res.status === 422 || res.status >= 500) && !signal.aborted) return cohere(key, { ...req, temperature: Math.min(1, req.temperature + 0.15) }, signal, false);
    throw new Error(`${res.status} ${body}`);
  }
  const data: any = await res.json();
  if (data?.finish_reason === 'MAX_TOKENS') throw new Cutoff('cut off');
  return (data?.message?.content ?? [])
    .filter((c: any) => c?.type === 'text')
    .map((c: any) => String(c.text ?? ''))
    .join('');
}

const PROVIDERS: Provider[] = [
  { name: 'groq', key: () => secret('GROQ_API_KEY', 'GROQ_KEY'), call: openAiCompatible('https://api.groq.com/openai/v1/chat/completions', 'openai/gpt-oss-120b', {
      reasoning_effort: 'low',
      include_reasoning: false,
    }) },
  {
    name: 'gemini',
    key: () => secret('GEMINI_API_KEY', 'GOOGLE_API_KEY'),
    call: openAiCompatible('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', 'gemini-2.5-flash'),
  },
  { name: 'cohere', key: () => secret('COHERE_KEY', 'COHERE_API_KEY', 'CO_API_KEY'), call: cohere },
];

export const availableProviders = () => PROVIDERS.filter((p) => !!p.key()).map((p) => p.name);

export async function chat(req: ChatReq): Promise<ChatRes> {
  const errors: string[] = [];
  for (const p of PROVIDERS) {
    const key = p.key();
    if (!key) continue;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), req.timeoutMs);
    const t0 = Date.now();
    try {
      const text = stripModelArtifacts(await p.call(key, req, ctl.signal)).trim();
      if (!text) throw new Error('empty reply');
      return { text, provider: p.name, ms: Date.now() - t0 };
    } catch (e: any) {
      errors.push(`${p.name}: ${ctl.signal.aborted ? 'timeout' : e?.message ?? e}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(errors.length ? errors.join(' | ') : 'No AI provider is configured.');
}

/** Groq Whisper: transcript with word timestamps. Keeps fillers when prompted to. */
export async function transcribe(audio: Blob, filename: string, prompt: string): Promise<{ text: string; words: { word: string; start: number; end: number }[]; duration: number }> {
  const key = secret('GROQ_API_KEY', 'GROQ_KEY');
  if (!key) throw new Error('No Groq key.');
  const form = new FormData();
  form.append('file', audio, filename);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  form.append('language', 'en');
  form.append('temperature', '0');
  form.append('prompt', prompt);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', body: form, headers: { Authorization: `Bearer ${key}` }, signal: ctl.signal });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const d: any = await res.json();
    return {
      text: String(d?.text ?? '').trim(),
      words: Array.isArray(d?.words) ? d.words.map((w: any) => ({ word: String(w.word ?? '').trim(), start: Number(w.start) || 0, end: Number(w.end) || 0 })) : [],
      duration: Number(d?.duration) || 0,
    };
  } finally {
    clearTimeout(timer);
  }
}

export const canTranscribe = () => !!secret('GROQ_API_KEY', 'GROQ_KEY');
