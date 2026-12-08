import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeExcluded } from '../src/timeline.js';

test('groups adjacent excluded samples without hiding any valid interval or reason', () => {
  const source = [
    { start: 1, end: 1, reason: '사람 미검출' },
    { start: 1.125, end: 1.25, reason: '필수 관절 가림' },
    { start: 1.375, end: 1.375, reason: '사람 미검출' },
    { start: 1.625, end: 1.75, reason: '필수 관절 가림' },
  ];
  assert.deepEqual(mergeExcluded(source, .125), [
    { start: 1, end: 1.375, reasons: ['사람 미검출', '필수 관절 가림'] },
    { start: 1.625, end: 1.75, reasons: ['필수 관절 가림'] },
  ]);
  assert.equal(source[0].end, 1);
});
