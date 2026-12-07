import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modeFor, scriptedNext } from './director';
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
  assert.match(wrap.say, /Thanks for that\. Nice work: you gave full, detailed answers\. I'm the barista now\. What can I get you\?/);
  const end = scriptedNext(plan, 1, 1, 'wrap', []);
  assert.equal(end.done, true);
  assert.match(end.say, /wrap/);
});
