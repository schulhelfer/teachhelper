import assert from 'node:assert/strict';
import test from 'node:test';

const {
  RANDOM_PICKER_CERTAIN_WEIGHT,
  RANDOM_PICKER_DEFAULT_WEIGHT,
  RANDOM_PICKER_MAX_WEIGHT,
  RANDOM_PICKER_MIN_WEIGHT,
  RANDOM_PICKER_SPIN_DURATION_MS,
  normalizeRandomPickerAutoDisableSelected,
  normalizeRandomPickerWeight,
  pickWeightedRandomPickerCandidate,
} = await import('../src/modules/random-picker/app.js');

test('the picker normalizes the automatic exclusion option to a boolean', () => {
  assert.equal(normalizeRandomPickerAutoDisableSelected(true), true);
  assert.equal(normalizeRandomPickerAutoDisableSelected(false), false);
  assert.equal(normalizeRandomPickerAutoDisableSelected('true'), false);
});

test('random picker weight normalization preserves the existing boundaries', () => {
  assert.equal(RANDOM_PICKER_MIN_WEIGHT, 0);
  assert.equal(RANDOM_PICKER_DEFAULT_WEIGHT, 1);
  assert.equal(RANDOM_PICKER_MAX_WEIGHT, 4);
  assert.equal(RANDOM_PICKER_CERTAIN_WEIGHT, 4);
  assert.equal(RANDOM_PICKER_SPIN_DURATION_MS, 3000);
  assert.equal(normalizeRandomPickerWeight(-3), 0);
  assert.equal(normalizeRandomPickerWeight(0), 0);
  assert.equal(normalizeRandomPickerWeight(1), 1);
  assert.equal(normalizeRandomPickerWeight(2), 2);
  assert.equal(normalizeRandomPickerWeight(3), 3);
  assert.equal(normalizeRandomPickerWeight(4), 4);
  assert.equal(normalizeRandomPickerWeight(9), 4);
  assert.equal(normalizeRandomPickerWeight('invalid'), 1);
});

test('weighted selection excludes impossible entries and follows the accumulated weight', () => {
  const candidates = [
    { id: 'zero', weight: 0 },
    { id: 'normal', weight: 1 },
    { id: 'double', weight: 2 },
    { id: 'triple', weight: 3 },
  ];
  assert.equal(pickWeightedRandomPickerCandidate(candidates, () => 0)?.id, 'normal');
  assert.equal(pickWeightedRandomPickerCandidate(candidates, () => 0.2)?.id, 'double');
  assert.equal(pickWeightedRandomPickerCandidate(candidates, () => 0.6)?.id, 'triple');
  assert.equal(pickWeightedRandomPickerCandidate([{ id: 'zero', weight: 0 }], () => 0), null);
});

test('the first certain entry wins independently of the random value', () => {
  const winner = { id: 'certain', weight: 4 };
  assert.equal(pickWeightedRandomPickerCandidate([
    { id: 'normal', weight: 1 },
    winner,
    { id: 'later-certain', weight: 4 },
  ], () => 0.999), winner);
});
