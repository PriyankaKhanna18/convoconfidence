import { availableProviders, canTranscribe, chat, Msg } from '@/server/llm';
import { json, rateLimited } from '@/server/env';

/** Tells the app which AI features the server can offer. Never returns a key. */
export function GET() {
  const providers = availableProviders();
  return json({ ready: providers.length > 0, providers, transcribe: canTranscribe() });
}

const ROLES = new Set(['system', 'user', 'assistant']);

export async function POST(request: Request) {
  if (rateLimited(request, 'chat', 40)) return json({ error: 'Too many requests. Wait a moment.' }, 429);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const messages: Msg[] = Array.isArray(body?.messages) ? body.messages : [];
  const size = messages.reduce((n, m) => n + String(m?.content ?? '').length, 0);
  if (!messages.length || messages.length > 80 || size > 24000 || messages.some((m) => !ROLES.has(m?.role) || typeof m?.content !== 'string')) {
    return json({ error: 'Bad request.' }, 400);
  }
  try {
    const out = await chat({
      messages,
      maxTokens: Math.min(Math.max(Number(body.maxTokens) || 200, 16), 600),
      temperature: Math.min(Math.max(Number(body.temperature) || 0, 0), 1),
      json: !!body.json,
      timeoutMs: Math.min(Math.max(Number(body.timeoutMs) || 8000, 2000), 15000),
    });
    return json(out);
  } catch (e: any) {
    console.error('[chat]', e?.message ?? e);
    return json({ error: 'The AI coach is unavailable right now.' }, 502);
  }
}
