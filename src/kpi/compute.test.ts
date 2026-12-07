import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  asksBack,
  computeKpis,
  confidenceIndex,
  countFillers,
  countRepairs,
  lowerIsBetter,
  mattr,
  pausesFromWords,
  placeLevel,
  scoreGroups,
  tokenize,
  Turn,
} from './compute';

test('fillers: um, uh, you know, filler-like', () => {
  assert.equal(countFillers(tokenize('Um, I was like, you know, tired. Uh yeah.')), 4);
  assert.equal(countFillers(tokenize('I like hiking and I would like a latte')), 0);
  assert.equal(countFillers(tokenize('Do you know what I mean')), 0);
});

test('repairs: repeats, restarts', () => {
  assert.equal(countRepairs(tokenize('I I went to the the store')), 2);
  assert.equal(countRepairs(tokenize('I went I went hiking')), 1);
  assert.equal(countRepairs(tokenize('It was good, I mean, great')), 1);
  assert.equal(countRepairs(tokenize('It was a relaxing weekend')), 0);
});

test('ask back detection, with or without a question mark', () => {
  assert.ok(asksBack('Pretty good, thanks! How about you?'));
  assert.ok(asksBack('pretty good how about you'));
  assert.ok(asksBack('It was chill. Did you do anything fun'));
  assert.ok(asksBack('Good, you?'));
  assert.ok(!asksBack('Good.'));
  assert.ok(!asksBack('I went hiking at Lands End'));
});

test('pauses from word timestamps', () => {
  const words = [
    { start: 0, end: 0.3 },
    { start: 0.35, end: 0.6 },
    { start: 1.0, end: 1.4 },
    { start: 3.6, end: 4.0 },
  ];
  assert.deepEqual(pausesFromWords(words), [400, 2200]);
});

test('mattr falls back to plain type-token ratio on short text', () => {
  assert.equal(mattr(['a', 'b', 'a', 'c']), 0.75);
  assert.equal(mattr([]), 0);
});

test('lowerIsBetter band scoring', () => {
  assert.equal(lowerIsBetter(0.8, 1, 2.5), 100);
  assert.equal(lowerIsBetter(2.5, 1, 2.5), 0);
  assert.equal(lowerIsBetter(1.75, 1, 2.5), 50);
});

// Hand-calculated example.
// Turn 1: 12 words, latency 1200 ms, 6000 ms long, pauses 400 + 2200 ms, asks back.
// Turn 2: 4 words incl. 1 filler ("um"), latency 1800 ms, 2000 ms long, no ask back.
const sample: Turn[] = [
  { coach: 'How was your weekend?', user: 'It was good, pretty relaxing. I went hiking at Lands End. You?', latencyMs: 1200, durationMs: 6000, pausesMs: [400, 2200] },
  { coach: 'Ready for the quiz?', user: 'Um, kind of yes', latencyMs: 1800, durationMs: 2000, pausesMs: [] },
];

test('computeKpis matches the hand calculation', () => {
  const k = computeKpis(sample);
  assert.equal(k.words, 16);
  assert.equal(k.turns, 2);
  assert.equal(k.latencyS, 1.5); // (1.2 + 1.8) / 2
  assert.equal(k.wordsPerTurn, 8); // 16 / 2
  assert.equal(k.fillersPer100, 6.3); // 1 / 16
  assert.equal(k.repairsPer100, 0);
  assert.equal(k.askBackRate, 0.5); // 1 of 2
  assert.equal(k.pausesPer100, 12.5); // 2 / 16
  assert.equal(k.meanPauseS, 1.3); // (0.4 + 2.2) / 2
  assert.equal(k.speechRateWpm, 120); // 16 words in 8 s
  assert.equal(k.longSilencesPerMin, 7.5); // 1 in 8 s
});

test('Confidence Index matches the hand calculation', () => {
  const g = scoreGroups(computeKpis(sample), 3);
  // latency 1.5 s -> 67; silences 7.5/min -> 0; 0.7*67 + 0.3*0 = 46.9 -> 47
  assert.equal(g.responsiveness, 47);
  // pauses 12.5 -> 28; mean pause 1.3 -> 25; fillers 6.3 -> 71; mean = 41.3 -> 41
  assert.equal(g.breakdown, 41);
  assert.equal(g.repair, 100);
  assert.equal(g.interaction, 100); // ask back 0.5 -> 100, 8 words per turn -> 100
  assert.equal(g.felt, 50);
  // 47*.25 + 41*.25 + 100*.15 + 100*.15 + 50*.2 = 62
  assert.equal(confidenceIndex(g), 62);
});

test('typed turns never count toward timing KPIs', () => {
  const k = computeKpis([{ coach: 'Hi', user: 'Good, you?', latencyMs: 900, durationMs: 0, pausesMs: [], typed: true, timing: 'typed', transcript: 'typed' }]);
  assert.equal(k.speechRateWpm, null);
  assert.equal(k.pausesPer100, null);
  assert.equal(k.latencyS, null);
});

test('recogniser-estimated timing is left out; audio timing counts', () => {
  const k = computeKpis([
    { coach: 'Hi', user: 'Pretty good thanks', latencyMs: 2500, durationMs: 1500, pausesMs: [], timing: 'recognizer', transcript: 'browser' },
    { coach: 'Nice', user: 'Yeah it was fun', latencyMs: 700, durationMs: 1200, pausesMs: [300], timing: 'audio', transcript: 'browser' },
  ]);
  assert.equal(k.latencyS, 0.7);
  assert.equal(k.pausesPer100, 25); // 1 pause in 4 timed words
});

test('fillers are only counted from transcripts that keep them', () => {
  const browser = computeKpis([{ coach: 'Hi', user: 'I went to the store', latencyMs: 500, durationMs: 1000, pausesMs: [], timing: 'audio', transcript: 'browser' }]);
  assert.equal(browser.fillersPer100, null);
  const whisper = computeKpis([{ coach: 'Hi', user: 'Um I went to the uh store', latencyMs: 500, durationMs: 1000, pausesMs: [], timing: 'audio', transcript: 'whisper' }]);
  assert.equal(whisper.fillersPer100, 28.6); // 2 of 7
});

test('missing parts are re-weighted, and empty sessions have no index', () => {
  assert.equal(confidenceIndex({ responsiveness: 80, breakdown: null, repair: null, interaction: null, felt: null }), 80);
  assert.equal(confidenceIndex(scoreGroups(computeKpis([]), null)), null);
});

test('placement never goes above Level 4, and slow café replies start at Level 1', () => {
  assert.equal(placeLevel(95, 0.8), 4);
  assert.equal(placeLevel(70, 3.1), 1);
  assert.equal(placeLevel(52, 1.2), 2);
  assert.equal(placeLevel(null, null), 1);
});
