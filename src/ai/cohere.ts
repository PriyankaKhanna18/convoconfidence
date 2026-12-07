import type { Kpis, Turn } from '@/kpi/compute';
import { create } from 'zustand';
import { useApp } from '@/store/useApp';

const URL = 'https://api.cohere.com/v2/chat';
export const COHERE_MODEL = 'command-a-plus-05-2026';

const SERVER = '/api/cohere';

/** True when the machine running the app holds a Cohere key (in .env). Not saved anywhere. */
export const useServerAi = create<{ ready: boolean }>(() => ({ ready: false }));

/** Asks the app's own server whether it has a key. The key itself never comes back. */
export async function probeServerAi() {
  try {
    const res = await fetch(SERVER);
    const data = res.ok ? await res.json() : null;
    useServerAi.setState({ ready: !!data?.ready });
  } catch {
    useServerAi.setState({ ready: false });
  }
}

/** Where live replies come from: a key typed into this browser, the server's .env key, or nowhere. */
export const aiSource = (): 'device' | 'server' | null => (useApp.getState().cohereKey ? 'device' : useServerAi.getState().ready ? 'server' : null);
export function useAiSource(): 'device' | 'server' | null {
  const device = useApp((s) => !!s.cohereKey);
  const server = useServerAi((s) => s.ready);
  return device ? 'device' : server ? 'server' : null;
}

export type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

export class CohereError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const friendly = (status: number) =>
  status === 401 || status === 403
    ? 'Cohere did not accept that key. Check it and try again.'
    : status === 429
      ? 'Cohere is rate-limiting this key. Wait a moment and try again.'
      : status === 0
        ? 'Could not reach Cohere. Check your connection.'
        : `Cohere returned an error (${status}).`;

/** One non-streaming chat call. The key is passed in or read from the device; it is never bundled. */
export async function chat(messages: Msg[], opts: { key?: string; maxTokens?: number; temperature?: number; json?: boolean; timeoutMs?: number } = {}): Promise<string> {
  const key = opts.key ?? useApp.getState().cohereKey;
  const viaServer = !key && useServerAi.getState().ready;
  if (!key && !viaServer) throw new CohereError(401, 'No Cohere API key has been added.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 9000);
  try {
    const res = await fetch(viaServer ? SERVER : URL, {
      method: 'POST',
      signal: ctl.signal,
      headers: { ...(viaServer ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: COHERE_MODEL,
        stream: false,
        // This model reasons before answering by default, which is slow and can use up the whole token budget.
        thinking: { type: 'disabled' },
        messages,
        max_tokens: opts.maxTokens ?? 120,
        temperature: opts.temperature ?? 0.6,
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!res.ok) throw new CohereError(res.status, friendly(res.status));
    const data = await res.json();
    const part = (data?.message?.content ?? []).find((c: any) => c?.type === 'text');
    const text = String(part?.text ?? '').trim();
    if (!text) throw new CohereError(500, 'Cohere sent back an empty reply.');
    return text;
  } catch (e) {
    if (e instanceof CohereError) throw e;
    throw new CohereError(0, friendly(0));
  } finally {
    clearTimeout(timer);
  }
}

/** Makes one tiny call to confirm a key works before it is saved. */
export const testKey = (key: string) => chat([{ role: 'user', content: 'Reply with the single word: ready' }], { key, maxTokens: 10, temperature: 0, timeoutMs: 12000 });

export type Scene = { character: string; setting: string; level?: number; learner?: string };

const clean = (s: string) =>
  s
    .trim()
    // Drop quotation marks only when they wrap the whole line.
    .replace(/^["“]([^"“”]*)["”]$/, '$1')
    .replace(/\*[^*]*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The coach's next spoken line. The lesson script supplies the beat to cover, so
 * lessons stay on topic; Cohere makes the line react to what the learner said.
 */
export async function coachLine(scene: Scene, turns: Pick<Turn, 'coach' | 'user'>[], scriptedNext: string): Promise<string> {
  const system = [
    `You are a voice partner in an English conversation practice app for adult immigrants. You are playing: ${scene.character}.`,
    `Setting: ${scene.setting}`,
    scene.level ? `The learner is at level ${scene.level} of 6, so use ${scene.level <= 2 ? 'simple, common words and short sentences' : 'natural everyday English'}.` : '',
    scene.learner ? `The learner's name is ${scene.learner}.` : '',
    'Rules: reply with ONE spoken line of at most 28 words. First react briefly and naturally to what the learner just said. If they asked you a question, answer it in a few words. Then move the conversation on.',
    'Stay in character. Never correct, grade or explain their English. No stage directions, no emoji, no quotation marks, plain text only.',
    `The lesson plan says your next line should cover this: "${scriptedNext}". Keep that purpose, but adapt the wording to what the learner said.`,
  ]
    .filter(Boolean)
    .join('\n');
  const history: Msg[] = turns.flatMap((t) => [
    { role: 'assistant' as const, content: t.coach },
    { role: 'user' as const, content: t.user },
  ]);
  const out = clean(await chat([{ role: 'system', content: system }, ...history], { maxTokens: 90, temperature: 0.7, timeoutMs: 7000 }));
  if (!out || out.split(' ').length > 60) throw new CohereError(500, 'Unusable reply.');
  return out;
}

/** Reads the first complete JSON object in a reply. The model sometimes writes the object twice. */
function firstJson(raw: string): any {
  const start = raw.indexOf('{');
  let depth = 0;
  let inString = false;
  for (let i = start; i >= 0 && i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(raw.slice(start, i + 1));
  }
  throw new CohereError(500, 'Unusable feedback.');
}

/**
 * Feedback wording for the debrief. Every number is computed in code and handed
 * to the model as a fact; the model only chooses the words.
 */
export async function debriefWords(turns: Turn[], k: Kpis, focus: string): Promise<{ well: string; next: string }> {
  const facts = [
    k.latencyS != null ? `average time to start replying: ${k.latencyS.toFixed(1)} s (goal under 1.0)` : 'time to reply: not measured',
    `fillers per 100 words: ${k.fillersPer100} (goal under 4)`,
    `words per turn: ${k.wordsPerTurn} (goal 8 to 40)`,
    k.askBackRate != null ? `asked a question back in ${Math.round(k.askBackRate * 100)}% of the turns where it fits (goal over half)` : '',
  ]
    .filter(Boolean)
    .join('; ');
  const transcript = turns.map((t) => `Partner: ${t.coach}\nLearner: ${t.user}`).join('\n');
  const system =
    'You are a warm, specific English conversation coach for adult immigrants. Give feedback on conversation confidence, not grammar. ' +
    'Use only the measurements you are given; never invent or change a number. Quote a few of the learner\'s own words when it helps. ' +
    'Return JSON with exactly two string keys: "well" (one thing they did well) and "next" (one concrete thing to try next time, with an example phrase). ' +
    'Each value is one or two short sentences, under 40 words, starting with a lowercase "you".';
  const user = `Lesson focus: ${focus}\nMeasurements: ${facts}\n\nTranscript:\n${transcript}\n\nReturn the JSON now.`;
  const raw = await chat(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    { maxTokens: 220, temperature: 0.4, json: true, timeoutMs: 12000 },
  );
  const parsed = firstJson(raw);
  const well = clean(String(parsed.well ?? ''));
  const next = clean(String(parsed.next ?? ''));
  if (!well || !next) throw new CohereError(500, 'Unusable feedback.');
  return { well, next };
}
