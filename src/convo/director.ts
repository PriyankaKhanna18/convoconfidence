import { aiReady, chatJson, cleanLine, Msg } from '@/ai/client';
import { DIAGNOSTIC } from '@/content';
import { Fact, praiseLine } from '@/kpi/praise';
import type { Plan, Segment } from './plan';

// Decides what the coach says next. The AI writes the words and reacts to the
// learner; code decides how long each part lasts, so every conversation still
// covers what it must (a fair placement, the lesson's scene).

export type Line = { who: 'coach' | 'user'; text: string; seg: number };

export type Mode = 'continue' | 'may_end' | 'wrap';

export type Next = {
  say: string;
  /** The current part is finished. `say` only closes it; the next part starts with `transition`. */
  done: boolean;
  /** Spoken as separate lines after `say` when moving to the next part: the coach's cue, then the new opener. */
  transition?: { cue?: string; opener: string };
  /** A lesson the coach recommended, if any. */
  lesson?: string;
  source: 'ai' | 'script';
};

/** How long a part may run, decided in code from how many turns the learner has had in it. */
export function modeFor(seg: Segment, userTurnsInSeg: number, askedQuestion = false): Mode {
  // A question from the learner gets a real answer and the chance to reply, so the
  // part gets one extra turn instead of being cut off mid-exchange.
  if (askedQuestion && userTurnsInSeg <= seg.maxTurns) return userTurnsInSeg >= seg.minTurns ? 'may_end' : 'continue';
  if (userTurnsInSeg >= seg.maxTurns) return 'wrap';
  if (userTurnsInSeg >= seg.minTurns) return 'may_end';
  return 'continue';
}

const levelStyle = (level: number) =>
  level === 0
    ? 'You do not know their level yet: use clear, everyday English at a natural pace.'
    : level <= 2
      ? 'They are at an early level: use simple, common words and short sentences.'
      : 'Use natural everyday American English, including common casual expressions.';

function system(plan: Plan, segIdx: number, mode: Mode, facts: Fact[]): string {
  const seg = plan.segments[segIdx];
  const next = plan.segments[segIdx + 1];
  const L = plan.learner;
  const last = !next;
  const wrapHow = last
    ? plan.kind === 'free'
      ? `This ends the chat. Thank them warmly, mention one or two specific things they did well from the PRAISE list (skip praise if the list is empty), recommend one lesson from the allowed list with a short reason, and say goodbye. Do not ask a question. Put the lesson id in "lesson". Up to 60 words.`
      : `This ends the whole conversation. ${seg.speaker === 'your coach' ? '' : `First close the scene in one short in-character sentence, then step out of the role and speak as their coach: `}thank them, name one or two specific things they did well from the PRAISE list (if the list is empty, praise their effort without inventing details), and say a warm goodbye. Do not ask a question. Up to 60 words.`
    : `Close this part in a short, natural reply: ${seg.speaker === 'your coach' ? '' : 'step out of the role and speak as their coach: '}briefly react to (or answer) what they just said, thank them for this part, and give one short specific compliment taken from the PRAISE list (if the list is empty, just thank them warmly). Do NOT ask a question and do NOT introduce or mention the next part: the app does that right after you. Up to 35 words.`;

  const modeRule =
    mode === 'continue'
      ? 'Keep this part going. Set "done" to false.'
      : mode === 'may_end'
        ? `If the goals of this part are covered, wrap it up now and set "done" to true: ${wrapHow} Otherwise keep going and set "done" to false.`
        : `Wrap up this part now and set "done" to true: ${wrapHow}`;

  return [
    `You are the live voice partner in ConvoConfidence, a speaking-practice app that helps adult immigrants feel confident in everyday American English conversations.`,
    `Your name as their coach is ${plan.coachName}. Right now you are playing: ${seg.speaker}. Setting: ${seg.setting}`,
    `Learner: ${L.name}${L.language ? `, first language ${L.language}` : ''}${L.role ? `, ${L.role.toLowerCase()}` : ''}${L.field ? ` (${L.field})` : ''}.`,
    plan.memory ? `What you know about them (from the app's own measurements):\n${plan.memory}` : '',
    `How to talk: like a real person in a spoken conversation, the way a good voice assistant sounds. Warm, relaxed, contractions, short sentences. ${levelStyle(L.level)} ${plan.style ?? ''}`,
    'Rules:',
    '- First react to what the learner actually said (its meaning, not their grammar).',
    '- If the learner asked you a question, your reply MUST begin by answering it, briefly and in character (make up plausible details if needed). Only then move on.',
    '- Speak in your own words. Never copy example lines, goals or the scene outline word for word.',
    '- If their reply was very short, unclear or off-topic, gently ask one simple follow-up instead of moving on.',
    '- Actively work through the goals for this part, one at a time and in order. A goal the learner has already covered by themselves is done: never ask for something they already told you. If a goal has not happened yet, make it happen now (for example, if a goal says to tell them something is unavailable, do it in this reply).',
    '- Unless you are closing this part (done is true), always end your reply with something the learner can respond to, usually a short question. Never leave them with nothing to answer.',
    '- Never correct their grammar or pronunciation, never lecture, never say you are an AI unless they ask.',
    '- At most one question per reply. No lists, emoji, stage directions, markdown or quotation marks around your reply.',
    `- Keep "say" under ${mode === 'continue' ? 30 : 40} words unless wrapping up.`,
    `This part: ${seg.label}. Goals for this part: ${seg.goals.join('; ')}.`,
    modeRule,
    `PRAISE list (measured by the app; you may only praise items from this list, never invent a detail or a number): ${facts.length ? facts.map((f) => `you ${f.fact}`).join('; ') : '(empty)'}`,
    plan.lessons?.length ? `Allowed lessons to recommend (id: title): ${plan.lessons.map((l) => `${l.id}: ${l.title}`).join('; ')}` : '',
    `Reply with JSON only: {"say": string, "done": boolean${plan.lessons?.length ? ', "lesson": string (an allowed lesson id, or "")' : ''}}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function history(lines: Line[]): Msg[] {
  const out: Msg[] = [];
  for (const l of lines.slice(-24)) {
    const role = l.who === 'coach' ? 'assistant' : 'user';
    const prev = out[out.length - 1];
    if (prev && prev.role === role) prev.content += ' ' + l.text;
    else out.push({ role, content: l.text });
  }
  return out;
}

/** The scripted line for when the AI is unavailable. Still acknowledges and praises from measurements. */
export function scriptedNext(plan: Plan, segIdx: number, userTurnsInSeg: number, mode: Mode, facts: Fact[]): Next {
  const seg = plan.segments[segIdx];
  const next = plan.segments[segIdx + 1];
  const ack = DIAGNOSTIC.acks[(segIdx + userTurnsInSeg) % DIAGNOSTIC.acks.length];
  const scripted = seg.fallback[userTurnsInSeg - 1];
  if (mode !== 'wrap' && scripted) return { say: scripted, done: false, source: 'script' };
  if (next) return { say: [`${ack} Thanks for that.`, praiseLine(facts, 1)].filter(Boolean).join(' '), done: true, transition: { cue: next.cue, opener: next.opener }, source: 'script' };
  const closing = plan.kind === 'free' ? `Thanks for chatting with me! ${praiseLine(facts)} I'll see you next time.` : `And that's a wrap! ${praiseLine(facts)} Let's look at how it went.`;
  return { say: closing, done: true, lesson: plan.lessons?.[0]?.id, source: 'script' };
}

/** Splits text into sentences without breaking "U.S.", "Dr." or "a.m.". */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  const tokens = text.split(/(\s+)/);
  for (let i = 0; i < tokens.length; i++) {
    cur += tokens[i];
    const tok = tokens[i];
    if (!/[.!?]["')\]]*$/.test(tok)) continue;
    // Abbreviations and initialisms do not end a sentence.
    if (/^(?:[A-Za-z]\.){1,}[A-Za-z]?\.?$/.test(tok.replace(/[?!"')\]]+$/, '')) && !/[?!]/.test(tok)) continue;
    if (/^(?:mr|mrs|ms|dr|prof|st|vs|etc|e\.g|i\.e)\.$/i.test(tok)) continue;
    out.push(cur.trim());
    cur = '';
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Removes questions from a closing line, so a part never ends on a question nobody gets to answer. */
export function withoutQuestions(say: string): string {
  return splitSentences(say)
    .filter((x) => !/\?["')\]]*$/.test(x))
    .join(' ')
    .trim();
}

/** True when the learner asked the coach something (so the coach should answer and let them reply). */
export function askedQuestion(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    t.includes('?') ||
    /\b(what about you|how about you|and you|tell me (a bit |a little |more )?about (yourself|you)|can you tell me|could you tell me|do you (have|know|like|think)|what do you|where are you|how are you)\b/.test(t)
  );
}

/** Asks the AI for the next line. Never throws: falls back to the script. */
export async function nextLine(plan: Plan, segIdx: number, lines: Line[], userTurnsInSeg: number, facts: Fact[]): Promise<Next> {
  const lastUser = [...lines].reverse().find((l) => l.who === 'user');
  const mode = modeFor(plan.segments[segIdx], userTurnsInSeg, !!lastUser && askedQuestion(lastUser.text));
  const nx = plan.segments[segIdx + 1];
  const transition = nx ? { cue: nx.cue, opener: nx.opener } : undefined;
  if (!aiReady()) return scriptedNext(plan, segIdx, userTurnsInSeg, mode, facts);
  try {
    const out = await chatJson<{ say?: unknown; done?: unknown; lesson?: unknown }>([{ role: 'system', content: system(plan, segIdx, mode, facts) }, ...history(lines)], {
      maxTokens: mode === 'continue' ? 140 : 220,
      temperature: 0.7,
      timeoutMs: 7000,
    });
    let say = cleanLine(String(out.say ?? ''));
    const words = say.split(/\s+/).length;
    if (!say || words > 90) throw new Error('unusable');
    const said = out.done === true || out.done === 'true';
    const done = mode === 'wrap' ? true : mode === 'may_end' ? said : false;
    const lesson = typeof out.lesson === 'string' && plan.lessons?.some((l) => l.id === out.lesson) ? out.lesson : undefined;
    if (!done) return { say, done, lesson, source: 'ai' };
    // Closing a part: never leave a question hanging. If the model asked one anyway
    // (it kept going when it had to stop), keep only what it said before it.
    if (nx || plan.kind !== 'free') {
      const closed = withoutQuestions(say);
      say = closed || (said ? say : 'Thanks for that, nice job.');
      if (!said && !/thank/i.test(say)) say = `${say} Thanks for that.`.trim();
    }
    return { say, done, lesson, transition, source: 'ai' };
  } catch {
    return scriptedNext(plan, segIdx, userTurnsInSeg, mode, facts);
  }
}
