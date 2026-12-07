import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askedQuestion, modeFor, scriptedNext, splitSentences, withoutQuestions } from './director';
import type { Plan } from './plan';

const plan: Plan = {
  kind: 'diagnostic',
  title: 't',
  coachName: 'Maya',
  learner: { name: 'Ana', level: 0, language: '', role: 'Student', field: '' },
  closing: 'coach',
  segments: [
    { key: 'a', label: 'A', speaker: 'your coach', setting: '', goals: ['g'], opener: 'Tell me about you.', fallback: ['What brought you here?'], minTurns: 1, maxTurns: 2, askBack: false, noise: 'off' },
    { key: 'b', label: 'B', speaker: 'a barista', setting: '', goals: ['g'], cue: "I'm the barista now.", opener: 'What can I get you?', fallback: [], minTurns: 1, maxTurns: 1, askBack: false, noise: 'off' },
  ],
};

test('code decides how long each part lasts', () => {
  assert.equal(modeFor(plan.segments[0], 0), 'continue');
  assert.equal(modeFor(plan.segments[0], 1), 'may_end');
  assert.equal(modeFor(plan.segments[0], 2), 'wrap');
});

test('scripted fallback acknowledges, praises and transitions', () => {
  const cont = scriptedNext(plan, 0, 1, 'may_end', []);
  assert.equal(cont.say, 'What brought you here?');
  assert.equal(cont.done, false);
  const wrap = scriptedNext(plan, 0, 2, 'wrap', [{ fact: 'x', spoken: 'gave full, detailed answers' }]);
  assert.equal(wrap.done, true);
  assert.match(wrap.say, /Thanks for that\. Nice work: you gave full, detailed answers\.$/);
  assert.deepEqual(wrap.transition, { cue: "I'm the barista now.", opener: 'What can I get you?' });
  const end = scriptedNext(plan, 1, 1, 'wrap', []);
  assert.equal(end.done, true);
  assert.match(end.say, /wrap/);
});

test('a question from the learner earns an extra turn instead of a cut-off', () => {
  assert.equal(modeFor(plan.segments[0], 2, true), 'may_end');
  assert.equal(modeFor(plan.segments[0], 3, true), 'wrap');
  assert.equal(askedQuestion('why don\'t you tell me a bit about yourself coach first'), true);
  assert.equal(askedQuestion('I work as a data analyst'), false);
});

test('closing lines drop questions without breaking U.S.', () => {
  assert.deepEqual(splitSentences('I moved to the U.S. last year. Why did you come?'), ['I moved to the U.S. last year.', 'Why did you come?']);
  assert.equal(withoutQuestions('I love hiking. Now, what made you pursue your Masters in the U.S.? Thanks for that.'), 'I love hiking. Thanks for that.');
});
