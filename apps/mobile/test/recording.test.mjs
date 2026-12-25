import assert from 'node:assert/strict';
import test from 'node:test';

import { formatDuration, formatSize, recordingSet } from '../src/workout/recording.ts';

test('video is recorded only from the countdown to the end of a set', () => {
  for (const phase of ['countdown', 'active', 'holding']) assert.equal(recordingSet(true, phase, 2), 2);
  for (const phase of ['loading', 'positioning', 'paused', 'resting', 'finished']) assert.equal(recordingSet(true, phase, 2), 0);
  assert.equal(recordingSet(false, 'active', 2), 0);
});

test('sizes are rounded up to whole megabytes', () => {
  assert.equal(formatSize(10), '1MB');
  assert.equal(formatSize(45 * 1024 * 1024), '45MB');
});

test('durations are shown as minutes and seconds', () => {
  assert.equal(formatDuration(42.4), '0:42');
  assert.equal(formatDuration(75), '1:15');
  assert.equal(formatDuration(0.2), '0:01');
});
