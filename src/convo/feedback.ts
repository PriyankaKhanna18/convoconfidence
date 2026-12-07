import { chatJson, cleanLine } from '@/ai/client';
import type { Kpis, Turn } from '@/kpi/compute';
import { praiseFacts } from '@/kpi/praise';

/**
 * Feedback wording after a session. Every number is measured in code and handed
 * to the model as a fact; the model only chooses the words.
 */
export async function feedbackWords(turns: Turn[], k: Kpis, focus: string, phrases?: string[]): Promise<{ well: string; next: string }> {
  const facts = [
    k.latencyS != null ? `average time to start replying: ${k.latencyS.toFixed(1)} s (goal under 1.0)` : 'time to reply: not measured',
    k.fillersPer100 != null ? `fillers per 100 words: ${k.fillersPer100} (goal under 4)` : '',
    `words per turn: ${k.wordsPerTurn} (goal 8 to 40)`,
    k.askBackRate != null ? `asked a question back in ${Math.round(k.askBackRate * 100)}% of the turns where it fits (goal over half)` : '',
  ]
    .filter(Boolean)
    .join('; ');
  const praise = praiseFacts(turns, { phrases })
    .map((f) => f.fact)
    .join('; ');
  const transcript = turns.map((t) => `Partner: ${t.coach}\nLearner: ${t.user}`).join('\n');
  const system =
    'You are a warm, specific English conversation coach for adult immigrants. Give feedback on conversation confidence, not grammar. ' +
    'Use only the measurements and praise items you are given; never invent or change a number. Quote a few of the learner\'s own words when it helps. ' +
    'Return JSON with exactly two string keys: "well" (one or two things they did well, start with "You") and "next" (one concrete thing to try next time, with an example phrase, start with "Next time"). ' +
    'Each value is one or two short sentences, under 40 words. "next" must be about something they did NOT already do well (check the measurements and goals); never suggest a move they already made.';
  const user = `Focus: ${focus}\nMeasurements: ${facts}\nThings they did well (measured): ${praise || 'none recorded'}\n\nTranscript:\n${transcript}\n\nReturn the JSON now.`;
  const parsed = await chatJson<{ well?: unknown; next?: unknown }>(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    { maxTokens: 260, temperature: 0.4, timeoutMs: 12000 },
  );
  const well = cleanLine(String(parsed.well ?? ''));
  const next = cleanLine(String(parsed.next ?? ''));
  if (!well || !next) throw new Error('Unusable feedback.');
  return { well, next };
}
