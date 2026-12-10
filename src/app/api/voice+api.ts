import { json, rateLimited, secret } from '@/server/env';

/**
 * Server-side door to Cartesia text-to-speech. The key stays on the server.
 */
const URL = 'https://api.cartesia.ai/tts/bytes';
const VERSION = '2026-08-14';
const MODEL = 'sonic-3.6';
const NAMES = ['CARTESIA_KEY', 'CARTESIA_API_KEY'];
// Both are general American voices from Cartesia's public library.
const VOICES: Record<string, string> = {
  'Female voice': 'db6b0ed5-d5d3-463d-ae85-518a07d3c2b4', // Skylar
  'Male voice': '47c38ca4-5f35-497b-b1a3-415245fb35e1', // Daniel
  // Characters the coach plays (barista, professor...) get their own American voices,
  // so they never sound like the coach.
  'f-young': 'e8e5fffb-252c-436d-b842-8879b84445b6', // Cathy
  'f-adult': '9626c31c-bec5-4cca-baa8-f8ba9e84c8bc', // Jacqueline
  'f-mature': '26403c37-80c1-4a1a-8692-540551ca2ae5', // Marian
  'm-young': '630ed21c-2c5c-41cf-9d82-10a7fd668370', // Corey
  'm-adult': 'c961b81c-a935-4c17-bfb3-ba2239de8c2f', // Kyle
  'm-mature': '1fcd23d0-bf12-4896-8f60-4f21ef5c9b98', // Austin
};

const serverKey = () => secret(...NAMES);

/** Tells the app whether a server key exists. Never returns the key. */
export function GET() {
  return json({ ready: !!serverKey() });
}

/** Turns one coach line into MP3 audio. */
export async function POST(request: Request) {
  if (rateLimited(request, 'tts', 150)) return json({ error: 'Too many requests.' }, 429);
  const key = serverKey();
  if (!key) return json({ error: 'No Cartesia key on the server.' }, 401);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const speed = body?.speed === 'slow' ? 'slow' : undefined;
  if (!text || text.length > 800) return json({ error: 'Bad request.' }, 400);
  const res = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Cartesia-Version': VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model_id: MODEL,
      transcript: text,
      voice: { id: VOICES[body.voice] ?? VOICES['Female voice'] },
      ...(speed ? { generation_config: { speed: 0.65 } } : {}),
      output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 },
      language: 'en',
    }),
  });
  // Pass "busy" through, so the app retries instead of switching to the backup voice.
  if (!res.ok) return json({ error: `Cartesia answered ${res.status}.` }, res.status === 401 ? 401 : res.status === 429 ? 429 : 502);
  return new Response(await res.arrayBuffer(), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
}
