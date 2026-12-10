import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coachLook, lookFor } from './looks';

test('roles are dressed for the part', () => {
  const barista = lookFor('a barista at a busy campus café');
  assert.equal(barista.outfit, 'apron');
  assert.equal(barista.color, '#1E6B4A');
  assert.ok(lookFor("a front-desk receptionist at a doctor's office").extras.includes('headset'));
  assert.ok(lookFor('a university professor holding office hours').extras.includes('glasses'));
  assert.equal(lookFor('a cashier at a grocery store').outfit, 'vest');
  assert.ok(lookFor('Bus driver').extras.includes('cap'));
  assert.equal(lookFor('a grumpy airline gate agent').outfit, 'uniform');
});

test('the same role always looks the same', () => {
  assert.deepEqual(lookFor('a friendly classmate'), lookFor('a friendly classmate'));
});

test('names set gender, and the voice matches the look', () => {
  const mike = lookFor('Mike, a landlord');
  assert.equal(mike.gender, 'male');
  assert.ok(mike.voice.startsWith('m-'));
  const dana = lookFor('Dana, a receptionist');
  assert.equal(dana.gender, 'female');
  assert.ok(dana.voice.startsWith('f-'));
});

test('the coach matches the chosen voice', () => {
  assert.deepEqual(lookFor('your coach', 'Male voice'), coachLook('Male voice'));
  assert.equal(coachLook('Female voice').hair, 'long');
  assert.equal(coachLook('Male voice').gender, 'male');
});
