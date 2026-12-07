import { canTranscribe, transcribe } from '@/server/llm';
import { json, rateLimited } from '@/server/env';

// Hints Whisper to write fillers down instead of cleaning them away.
const PROMPT = 'Um, uh, so, like, you know, I mean... Hmm. Okay, so I, uh, I went to the, um, the café.';

/** Audio of one user turn in, transcript with word timestamps out. */
export async function POST(request: Request) {
  if (!canTranscribe()) return json({ error: 'Transcription is not set up.' }, 501);
  if (rateLimited(request, 'stt', 40)) return json({ error: 'Too many requests.' }, 429);
  const type = request.headers.get('content-type') ?? '';
  const audio = await request.blob();
  if (!audio.size || audio.size > 4_000_000) return json({ error: 'Bad audio.' }, 400);
  const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
  try {
    return json(await transcribe(new Blob([audio], { type: type || 'audio/webm' }), `turn.${ext}`, PROMPT));
  } catch (e: any) {
    console.error('[transcribe]', e?.message ?? e);
    return json({ error: 'Transcription failed.' }, 502);
  }
}
