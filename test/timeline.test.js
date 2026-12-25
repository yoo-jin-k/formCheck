import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeExcluded } from '../src/timeline.js';

test('groups adjacent excluded samples without hiding any valid interval or reason', () => {
  const source = [
    { start: 1, end: 1, reason: 'no_person' },
    { start: 1.125, end: 1.25, reason: 'joints_hidden' },
    { start: 1.375, end: 1.375, reason: 'no_person' },
    { start: 1.625, end: 1.75, reason: 'joints_hidden' },
  ];
  assert.deepEqual(mergeExcluded(source, .125), [
    { start: 1, end: 1.375, reasons: ['no_person', 'joints_hidden'] },
    { start: 1.625, end: 1.75, reasons: ['joints_hidden'] },
  ]);
  assert.equal(source[0].end, 1);
});
