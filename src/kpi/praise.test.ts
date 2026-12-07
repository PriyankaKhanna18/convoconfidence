import assert from 'node:assert/strict';
import { test } from 'node:test';
import { praiseFacts, praiseLine } from './praise';
import { alignWords, soundTips } from '../accent/analyze';
import { cleanLine, firstJson, stripModelArtifacts } from '../ai/sanitize';
import { mergeState } from '../auth/merge';
import { pausesOf } from '../voice/mic';

test('praise only comes from measured facts', () => {
  const facts = praiseFacts([
    { coach: 'What can I get you?', user: 'Hi, can I get a medium latte please?', latencyMs: 600, durationMs: 2000, pausesMs: [], timing: 'audio', transcript: 'browser', askBackNatural: false },
    { coach: 'For here?', user: 'To go, thanks. How is your day going?', latencyMs: 800, durationMs: 1800, pausesMs: [], timing: 'audio', transcript: 'browser', askBackNatural: true },
  ], { phrases: ['Hi! Can I get a medium latte, please?'] });
  const text = facts.map((f) => f.fact).join(' | ');
  assert.match(text, /replied quickly: on average 0\.7 s/);
  assert.match(text, /asked a question back/);
  assert.match(text, /target phrase/);
  assert.match(text, /polite/);
  assert.doesNotMatch(text, /filler/); // browser transcripts can't prove "no fillers"
});

test('no facts means no invented praise', () => {
  assert.deepEqual(praiseFacts([{ coach: 'Hi', user: 'ok', latencyMs: null, durationMs: 0, pausesMs: [], typed: true }]), []);
  assert.equal(praiseLine([]), 'Thanks for sticking with it.');
});

test('model artifacts and control tokens are removed', () => {
  assert.equal(cleanLine('Sure thing! One latte coming up.<EOS_TOKEN>'), 'Sure thing! One latte coming up.');
  assert.equal(cleanLine('<|START_RESPONSE|>Hey there!<|END_RESPONSE|></s>'), 'Hey there!');
  assert.equal(cleanLine('<think>plan the reply</think>"Nice, how about you?"'), 'Nice, how about you?');
  assert.equal(cleanLine('Barista: **Great** choice! [EOS]'), 'Great choice!');
  assert.equal(stripModelArtifacts('a<eos>b'), 'ab');
  assert.deepEqual(firstJson('ok {"say":"Hi <EOS_TOKEN>","done":false} {"say":"x"}'), { say: 'Hi ', done: false });
  assert.equal(firstJson('no json here'), null);
});

test('accent alignment marks missed words', () => {
  const r = alignWords('Can I get a bottle of water please', 'can I get a model of water please');
  assert.equal(r.score, 88);
  assert.deepEqual(r.marks.filter((m) => !m.heard).map((m) => m.word), ['bottle']);
  assert.equal(soundTips('Can I get a bottle of water please', ['bottle'])[0].id, 'flap');
  assert.equal(alignWords('Thank you', 'thank you').score, 100);
});

test('pauses come from gaps between speech spans', () => {
  assert.deepEqual(pausesOf([{ start: 0, end: 1000 }, { start: 1100, end: 2000 }, { start: 2600, end: 3000 }]), [600]);
});

test('sync merge keeps progress from both sides', () => {
  const local = { onboarded: true, xp: 30, done: { a: 5 }, sessions: [{ id: 's1', at: 2 }], missions: { a: 'todo' }, days: ['2026-12-01'], phrases: [{ text: 'hi', step: 0 }] };
  const remote = { onboarded: true, xp: 50, done: { a: 3, b: 4 }, sessions: [{ id: 's0', at: 1 }], missions: { a: 'done' }, days: ['2026-11-30'], phrases: [{ text: 'hi', step: 2 }] };
  const m = mergeState(local, remote);
  assert.equal(m.xp, 50);
  assert.deepEqual(m.done, { a: 3, b: 4 });
  assert.deepEqual(m.sessions.map((s: any) => s.id), ['s0', 's1']);
  assert.equal(m.missions.a, 'done');
  assert.deepEqual(m.days, ['2026-11-30', '2026-12-01']);
  assert.equal(m.phrases[0].step, 2);
  assert.deepEqual(mergeState(local, null), local);
});
