/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

/**
 * Server-side door to Cohere. The key is read from the environment or a .env
 * file on the machine running the app, so it never reaches the browser bundle.
 */
const URL = 'https://api.cohere.com/v2/chat';
const MODEL = 'command-a-plus-05-2026';
const NAMES = ['COHERE_KEY', 'COHERE_API_KEY', 'CO_API_KEY'];

let cached: string | undefined;
function serverKey(): string {
  if (cached !== undefined) return cached;
  for (const n of NAMES) if (process.env[n]) return (cached = process.env[n]!.trim());
  // Also look in .env beside the app folder and one level up.
  for (const file of [path.join(process.cwd(), '.env'), path.join(process.cwd(), '..', '.env')]) {
    try {
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*)\s*$/);
        if (m && NAMES.includes(m[1])) {
          const v = m[2].replace(/^['"]|['"]$/g, '').trim();
          if (v) return (cached = v);
        }
      }
    } catch {
      // No file here; try the next place.
    }
  }
  return (cached = '');
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Tells the app whether a server key exists. Never returns the key. */
export function GET() {
  return json({ ready: !!serverKey() });
}

export async function POST(request: Request) {
  const key = serverKey();
  if (!key) return json({ error: 'No Cohere key on the server.' }, 401);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  if (!Array.isArray(body?.messages) || body.messages.length > 60) return json({ error: 'Bad request.' }, 400);
  const res = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      thinking: { type: 'disabled' },
      messages: body.messages,
      max_tokens: Math.min(Number(body.max_tokens) || 120, 400),
      temperature: Math.min(Math.max(Number(body.temperature) || 0, 0), 1),
      ...(body.response_format?.type === 'json_object' ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
