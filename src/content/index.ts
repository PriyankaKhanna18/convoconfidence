import a from './levels-1-2.json';
import b from './levels-3-6.json';
import diagnosticJson from './diagnostic.json';

export type Noise = 'off' | 'low' | 'medium' | 'high';

export type QuizQ = { q: string; options: string[]; answer: number; why: string };

export type Roleplay = {
  label: string;
  setting: string;
  character: string;
  noise: Noise;
  hint: string;
  lines: string[];
  askBack?: boolean[];
};

export type Lesson = {
  id: string;
  title: string;
  rule: string;
  steps?: string[];
  phrases: string[];
  quiz: QuizQ[];
  roleplay: Roleplay;
  better: { safe: string; natural: string; bold: string };
  mission: { kind?: 'cafe' | 'phone'; title: string; task: string; easier: string };
};

export type Unit = { title: string; lessons: Lesson[] };
export type Level = { n: number; name: string; tagline: string; units: Unit[]; boss: Lesson };

export const LEVELS = [...(a as unknown as Level[]), ...(b as unknown as Level[])];

export type LessonRef = { lesson: Lesson; level: Level; unitIndex: number; lessonIndex: number; isBoss: boolean };

const index = new Map<string, LessonRef>();
LEVELS.forEach((level) => {
  level.units.forEach((unit, unitIndex) =>
    unit.lessons.forEach((lesson, lessonIndex) => index.set(lesson.id, { lesson, level, unitIndex, lessonIndex, isBoss: false })),
  );
  index.set(level.boss.id, { lesson: level.boss, level, unitIndex: level.units.length, lessonIndex: 0, isBoss: true });
});

export const findLesson = (id: string) => index.get(id);

/** Every lesson of a level in order, with the boss battle last. */
export const lessonsOf = (level: Level): Lesson[] => [...level.units.flatMap((u) => u.lessons), level.boss];

export function lessonTag(ref: LessonRef): string {
  return ref.isBoss
    ? `LEVEL ${ref.level.n} · BOSS BATTLE`
    : `LEVEL ${ref.level.n} · UNIT ${ref.unitIndex + 1} · LESSON ${ref.lessonIndex + 1}`;
}

export type DiagPart = {
  key: string;
  label: string;
  noise: Noise;
  speaker: string;
  cue?: string;
  proOnly?: boolean;
  opener: string;
  goals: string[];
  fallback: string[];
  minTurns: number;
  maxTurns: number;
  askBack: boolean;
};
export const DIAGNOSTIC = diagnosticJson as unknown as { parts: DiagPart[]; selfRating: string[]; acks: string[] };
