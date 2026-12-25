import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { measurePose } from '../src/pose-frame.js';
import { summarize } from '../src/squat.js';

const { lunge } = exercises;

// 정면에서 오른발을 내디딜 때 뒷발 가시성과 양발 높이를 따로 조절합니다.
function frame(time, hipY, leftY, rightY, visibility = 1) {
  const pose = [];
  for (const side of [0, 1]) {
    const x = .48 + side * .04;
    pose[11 + side] = { x, y: hipY - .2, visibility: 1 };
    pose[23 + side] = { x, y: hipY, visibility: 1 };
    pose[25 + side] = { x, y: .62, visibility: 1 };
    pose[27 + side] = { x, y: side ? rightY : leftY, visibility: side ? 1 : visibility };
  }
  return measurePose(pose, 100, 100, time, lunge);
}

test('overlapping ankles allow a stable start without estimating the far knee angle', () => {
  const coach = createLiveCoach(lunge);
  const top = time => frame(time, .4, .8, .8, .55);
  assert.equal(top(0).position.angles[0], null);
  for (const t of [0, .125, .25]) assert.equal(coach.push(top(t)).phase, 'positioning');
  assert.equal(coach.push(top(.375)).phase, 'active');
});

test('front lunge requires a distinct step and return even when the rear ankle disappears', () => {
  const top = frame(0, .4, .8, .8);
  const step = frame(.25, .46, .8, .92);
  const bottom = frame(.5, .55, .8, .92, .1);
  assert.equal(bottom.position.ankles[0], null);
  assert.equal(lunge.canStart(bottom.position, top.position), false);
  assert.equal(lunge.frontAngle(bottom.position, top.position), bottom.position.angles[1]);
  assert.equal(lunge.canStart(frame(.25, .5, .91, .92).position, top.position), false);
  const attempt = [top, step, bottom, frame(1, .4, .8, .92)];
  assert.equal(summarize(attempt, lunge).repetitions.length, 0);
  assert.equal(summarize([...attempt, frame(1.25, .4, .8, .8)], lunge).repetitions.length, 1);
});
