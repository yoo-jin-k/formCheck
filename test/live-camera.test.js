import assert from 'node:assert/strict';
import test from 'node:test';
import { filterLivePoseCandidates, validateLiveFrame } from '../src/live-camera.js';
import { exercises } from '../src/exercises.js';
import { kneeAngle } from '../src/squat.js';

test('live side view uses visible shoulder, hip, knee and ankle when face and toes are obscured', () => {
  const pose = [];
  const point = (y, visibility = 1) => ({ x: .5, y, visibility });
  pose[0] = point(.1, .3);
  pose[11] = point(.2);
  pose[23] = point(.4);
  pose[25] = point(.6);
  pose[27] = point(.8);
  pose[31] = point(.85, .3);
  const angle = kneeAngle(pose, 640, 480);
  const position = exercises.squat.measure(pose, 640, 480, angle);
  const measured = { pose, angle, position, reason: null };
  assert.ok(position);
  assert.equal(validateLiveFrame(measured, false).reason, null);
  assert.equal(validateLiveFrame(measured, false).pose, pose);
});

test('live mode holds when measurement is missing or the torso estimate is inverted', () => {
  const missing = { pose: [], angle: null, position: null, reason: '필수 관절 가림·잘림 또는 낮은 신뢰도' };
  assert.equal(validateLiveFrame(missing, false).reason, missing.reason);
  const invalid = validateLiveFrame({ pose: [], angle: 160, position: {}, reason: null }, true);
  assert.equal(invalid.position, null);
  assert.match(invalid.reason, /몸통 방향/);
});

test('live candidate filter keeps a second person with visible torso landmarks', () => {
  const main = [];
  const weak = [];
  const second = [];
  const person = (x, y, visibility = 1) => ({ x, y, visibility });
  main[11] = person(.3, .2);
  main[23] = person(.3, .4);
  weak[12] = person(.7, .2);
  weak[24] = person(.7, .4, .2);
  second[12] = person(.7, .2);
  second[24] = person(.7, .4);
  assert.deepEqual(filterLivePoseCandidates([main, weak]), [main]);
  assert.deepEqual(filterLivePoseCandidates([main, second]), [main, second]);
  assert.deepEqual(filterLivePoseCandidates([weak]), [weak]);
});
