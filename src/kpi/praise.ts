import { asksBack, countFillers, tokenize, Turn } from './compute';

// Things the learner did well, measured in code. The AI coach may only praise
// items from this list, so praise is never invented.

export type Fact = {
  /** For the model: a precise, measured statement. */
  fact: string;
  /** For spoken praise without AI: completes "you ...". */
  spoken: string;
};

const quote = (s: string) => (s.length > 48 ? s.slice(0, 45).trimEnd() + '...' : s);

/** Words that carry a target phrase, so "Can I get a medium latte" matches "Can I get". */
function phraseCore(p: string): string[] {
  const words = tokenize(p).filter((w) => !['a', 'an', 'the', 'hi', 'oh', 'please', 'thanks', 'i', 'it', 'is'].includes(w));
  return words.slice(0, 3);
}

export function praiseFacts(turns: Turn[], opts: { phrases?: string[]; askBackNatural?: boolean } = {}): Fact[] {
  const out: Fact[] = [];
  const spoken = turns.filter((t) => t.user.trim());
  if (!spoken.length) return out;

  const timed = spoken.filter((t) => !t.typed && t.timing !== 'recognizer' && t.latencyMs != null);
  if (timed.length) {
    const avg = timed.reduce((n, t) => n + (t.latencyMs ?? 0), 0) / timed.length / 1000;
    if (avg <= 1.2) out.push({ fact: `replied quickly: on average ${avg.toFixed(1)} s after the other person finished (goal under 1.0 s)`, spoken: 'jumped in quickly with your replies' });
  }

  const longest = spoken.map((t) => ({ t, n: tokenize(t.user).length })).sort((a, b) => b.n - a.n)[0];
  if (longest && longest.n >= 12) out.push({ fact: `gave a full answer of ${longest.n} words: "${quote(longest.t.user)}"`, spoken: 'gave full, detailed answers' });

  if (opts.askBackNatural !== false) {
    const q = spoken.find((t) => t.askBackNatural !== false && asksBack(t.user));
    if (q) out.push({ fact: `asked a question back: "${quote(q.user)}"`, spoken: 'asked a question back, which keeps a conversation going' });
  }

  const all = spoken.map((t) => t.user.toLowerCase()).join(' ');
  const used = (opts.phrases ?? []).find((p) => {
    const core = phraseCore(p);
    return core.length >= 2 && core.every((w) => all.includes(w));
  });
  if (used) out.push({ fact: `used a target phrase from the lesson, close to "${used}"`, spoken: `used the phrase "${quote(used)}"` });

  if (/\b(please|thanks|thank you|appreciate)\b/.test(all)) out.push({ fact: 'was polite: said please or thanks', spoken: 'kept it polite and friendly' });

  const whisper = spoken.filter((t) => t.transcript === 'whisper');
  const wWords = whisper.flatMap((t) => tokenize(t.user));
  if (wWords.length >= 15 && countFillers(wWords) === 0) out.push({ fact: `spoke ${wWords.length} words with no filler words like "um" or "uh"`, spoken: 'spoke smoothly without fillers' });

  const kept = spoken.find((t) => !t.typed && t.pausesMs.some((p) => p >= 1200) && tokenize(t.user).length >= 8);
  if (kept) out.push({ fact: 'paused to think and then kept going instead of giving up', spoken: 'kept going after a pause' });

  return out;
}

/** "Great job: you X and Y." Built in code for when the AI coach is unavailable. */
export function praiseLine(facts: Fact[], max = 2): string {
  const picks = facts.slice(0, max).map((f) => f.spoken);
  if (!picks.length) return 'Thanks for sticking with it.';
  return `Nice work: you ${picks.length === 1 ? picks[0] : picks.slice(0, -1).join(', ') + ' and ' + picks[picks.length - 1]}.`;
}
