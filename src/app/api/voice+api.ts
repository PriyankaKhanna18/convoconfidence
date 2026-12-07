/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

/**
 * Server-side door to Cartesia text-to-speech. The key is read from the
 * environment or a .env file on the machine running the app, so it never
 * reaches the browser bundle.
 */
const URL = 'https://api.cartesia.ai/tts/bytes';
const VERSION = '2026-08-14';
const MODEL = 'sonic-3.6';
const NAMES = ['CARTESIA_KEY', 'CARTESIA_API_KEY'];
// Both are general American voices from Cartesia's public library.
const VOICES: Record<string, string> = {
  'Female voice': 'db6b0ed5-d5d3-463d-ae85-518a07d3c2b4', // Skylar
  'Male voice': '47c38ca4-5f35-497b-b1a3-415245fb35e1', // Daniel
};

let cached: string | undefined;
function serverKey(): string {
  if (cached !== undefined) return cached;
  for (const n of NAMES) if (process.env[n]) return (cached = process.env[n]!.trim());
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

/** Turns one coach line into MP3 audio. */
export async function POST(request: Request) {
  const key = serverKey();
  if (!key) return json({ error: 'No Cartesia key on the server.' }, 401);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 800) return json({ error: 'Bad request.' }, 400);
  const res = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Cartesia-Version': VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model_id: MODEL,
      transcript: text,
      voice: { id: VOICES[body.voice] ?? VOICES['Female voice'] },
      output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 },
      language: 'en',
    }),
  });
  if (!res.ok) return json({ error: `Cartesia answered ${res.status}.` }, res.status === 401 ? 401 : 502);
  return new Response(await res.arrayBuffer(), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
}
