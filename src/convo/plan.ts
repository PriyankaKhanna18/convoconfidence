import { Brief, briefForPrompt } from '@/coach/brief';
import { DIAGNOSTIC, LessonRef, Noise } from '@/content';
import { DIFFICULTY, Difficulty, Persona, Scenario } from '@/content/personas';
import { Profile, useApp } from '@/store/useApp';

const coach = () => coachNameFor(useApp.getState().voice);

// A conversation is a list of segments. Each segment has goals for the AI to
// work towards, not lines to read. The scripted lines are only a fallback for
// when the AI is unreachable.

export type Segment = {
  key: string;
  /** Shown in the UI, e.g. "CAFÉ ORDER". */
  label: string;
  /** Who the AI plays in this part. */
  speaker: string;
  setting: string;
  goals: string[];
  /** Said by the coach just before the opener when switching to this part. */
  cue?: string;
  /** First line of this part. Spoken as written at the start; rephrased by the AI in transitions. */
  opener: string;
  /** Scripted follow-ups, used only when the AI is unavailable. */
  fallback: string[];
  minTurns: number;
  maxTurns: number;
  /** Whether asking a question back is a natural move here (for the KPI). */
  askBack: boolean;
  noise: Noise;
  phrases?: string[];
};

export type Learner = { name: string; level: number; language: string; role: string; field: string };

export type Plan = {
  kind: 'diagnostic' | 'lesson' | 'free' | 'practice';
  title: string;
  /** The coach's first name, matching the chosen voice. */
  coachName: string;
  learner: Learner;
  segments: Segment[];
  /** Extra style rule, e.g. difficulty. */
  style?: string;
  /** Coach memory, for the free chat. */
  memory?: string;
  /** Lessons the coach may recommend, by id. */
  lessons?: { id: string; title: string }[];
  /** How the last line sounds: the coach steps out of the role-play to give praise. */
  closing: 'coach' | 'in-character';
};

export const coachNameFor = (voice: string) => (voice === 'Male voice' ? 'Jordan' : 'Maya');

export const learnerOf = (p: Profile, level: number): Learner => ({
  name: p.name || 'there',
  level,
  language: p.language,
  role: p.role,
  field: p.field,
});

export function diagnosticPlan(p: Profile): Plan {
  const parts = DIAGNOSTIC.parts.filter((x) => !x.proOnly || p.role === 'Working professional');
  return {
    kind: 'diagnostic',
    coachName: coach(),
    title: 'Check-in',
    learner: learnerOf(p, 0),
    closing: 'coach',
    segments: parts.map((x) => ({
      key: x.key,
      label: x.label,
      speaker: x.speaker,
      setting: x.key === 'cafe' ? 'A busy campus café counter.' : 'A relaxed one-to-one chat in a speaking-practice app.',
      goals: x.goals,
      cue: x.cue,
      opener: x.opener.replace('{name}', p.name || 'there').replace('{coach}', coach()),
      fallback: x.fallback,
      minTurns: x.minTurns,
      maxTurns: x.maxTurns,
      askBack: x.askBack,
      noise: x.noise,
    })),
  };
}

/** A repeat run of a lesson's role-play: what to work on this time. */
export type Retry = { focus?: string };

export function lessonPlan(ref: LessonRef, p: Profile, retry?: Retry): Plan {
  const rp = ref.lesson.roleplay;
  const again = retry
    ? [
        'This is a repeat run of a scene the learner already did. Keep the same setting and character, but change the details (names, items, a small surprise) so it is not the same conversation.',
        ...(retry.focus ? [`The learner is working on this, from their last feedback: ${retry.focus} Give them chances to do it. Don't announce it during the scene.`] : []),
      ]
    : [];
  const beats = rp.lines.map((l, i) => `${i + 1}. "${l}"`).join(' ');
  return {
    kind: 'lesson',
    coachName: coach(),
    title: ref.lesson.title,
    learner: learnerOf(p, ref.level.n),
    closing: 'coach',
    segments: [
      {
        key: 'roleplay',
        label: rp.label,
        speaker: rp.character,
        setting: rp.setting,
        goals: [
          `Scene outline: the moments to get through, roughly in this order. These are examples of what happens, NOT a script: say them in your own words and react to the learner (skip a moment if they already covered it): ${beats}`,
          `The lesson is about: ${ref.lesson.rule}`,
          ...again,
        ],
        opener: rp.lines[0],
        fallback: rp.lines.slice(1),
        minTurns: Math.max(2, rp.lines.length - 1),
        maxTurns: rp.lines.length + 2,
        askBack: (rp.askBack ?? []).some(Boolean),
        noise: rp.noise,
        phrases: ref.lesson.phrases,
      },
    ],
  };
}

export function practicePlan(persona: Persona, scenario: Scenario, difficulty: Difficulty, p: Profile, level: number): Plan {
  return {
    kind: 'practice',
    coachName: coach(),
    title: `${persona.name}: ${scenario.title}`,
    learner: learnerOf(p, level),
    closing: 'coach',
    style: DIFFICULTY[difficulty].style,
    segments: [
      {
        key: 'practice',
        label: persona.name.toUpperCase(),
        speaker: persona.role,
        setting: persona.setting,
        goals: scenario.goals,
        opener: scenario.opener,
        fallback: scenario.fallback,
        minTurns: Math.max(3, scenario.goals.length),
        maxTurns: scenario.goals.length + 4,
        askBack: true,
        noise: persona.noise,
        phrases: scenario.phrases,
      },
    ],
  };
}

/** A custom persona the learner described in their own words. */
export function customPlan(who: string, situation: string, difficulty: Difficulty, p: Profile, level: number): Plan {
  return {
    kind: 'practice',
    coachName: coach(),
    title: `${who}: ${situation}`.slice(0, 60),
    learner: learnerOf(p, level),
    closing: 'coach',
    style: DIFFICULTY[difficulty].style,
    segments: [
      {
        key: 'practice',
        label: who.toUpperCase().slice(0, 24),
        speaker: who,
        setting: situation,
        goals: [`Play out this situation realistically: ${situation}`, 'Give the learner chances to ask, explain and respond', 'Bring it to a natural end'],
        opener: `Hi there! How can I help you?`,
        fallback: ['Okay, tell me a bit more.', 'Sure, I can help with that.', 'Anything else?'],
        minTurns: 3,
        maxTurns: 7,
        askBack: true,
        noise: 'off',
      },
    ],
  };
}

export function coachChatPlan(p: Profile, brief: Brief, opener: string): Plan {
  return {
    kind: 'free',
    coachName: coach(),
    title: 'Chat with coach',
    learner: learnerOf(p, brief.level),
    closing: 'coach',
    memory: briefForPrompt(brief),
    lessons: [brief.next, ...(brief.focus ? [brief.focus] : [])].map((l) => ({ id: l.id, title: l.title })),
    segments: [
      {
        key: 'coach',
        label: 'COACH',
        speaker: 'their personal speaking coach: warm, upbeat, practical, like a friendly mentor',
        setting: 'A relaxed one-to-one voice chat inside the practice app.',
        goals: [
          brief.missions.length ? `Ask how their real-world mission went ("${brief.missions[0].title}") and react to it` : 'Ask about their day or a conversation coming up that they want to feel ready for',
          'Have a real back-and-forth: listen, react, ask follow-ups, answer their questions honestly',
          brief.tip ? `At a natural moment, share this one tip in your own words: ${brief.tip.tip}` : 'Share one practical speaking tip that fits what they told you',
          `Before ending, recommend one lesson that fits (from the allowed list) and say why in one sentence`,
        ],
        opener,
        fallback: [
          "That's great to hear. What's one conversation coming up that you'd like to feel ready for?",
          'Nice. How do you think it will go?',
          brief.tip ? `Here's a tip for that: ${brief.tip.tip}` : 'One tip: when you answer, add one extra detail. It makes it easy for the other person to keep talking.',
        ],
        minTurns: 3,
        maxTurns: 10,
        askBack: false,
        noise: 'off',
      },
    ],
  };
}
