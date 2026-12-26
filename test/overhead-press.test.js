import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { frameFromCandidates, measurePose } from '../src/pose-frame.js';
import { summarize } from '../src/squat.js';

const width = 1000;
const height = 1000;

// 옆에서 본 선 사람입니다. 어깨(0.5, 0.3), 골반(0.5, 0.6)이고 팔꿈치와 손목만 바꿉니다. 양쪽 관절을 같게 둡니다.
function standing(elbow, wrist, visibility = 1) {
  const pose = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: 1 }));
  for (const [shoulder, elbowIndex, wristIndex, hip] of [[11, 13, 15, 23], [12, 14, 16, 24]]) {
    pose[shoulder] = { x: .5, y: .3, visibility: 1 };
    pose[hip] = { x: .5, y: .6, visibility: 1 };
    pose[elbowIndex] = { ...elbow, visibility };
    pose[wristIndex] = { ...wrist, visibility };
  }
  return pose;
}

// 바를 어깨 앞에 받친 자세, 머리 위로 다 민 자세, 팔을 내린 자세입니다.
const racked = (visibility = 1) => standing({ x: .55, y: .4 }, { x: .53, y: .28 }, visibility);
const lockout = standing({ x: .5, y: .15 }, { x: .5, y: .02 });
const hanging = standing({ x: .5, y: .45 }, { x: .5, y: .58 });

const frame = (time, pose) => measurePose(pose, width, height, time, exercises.press);

test('overhead press counts each press from the rack to lockout and back', () => {
  const coach = createLiveCoach(exercises.press);
  for (let time = 0; time <= 1; time += .125) coach.push(frame(time, racked()));
  assert.equal(coach.read().phase, 'active');
  let time = 1;
  for (let rep = 0; rep < 3; rep += 1) {
    for (const pose of [lockout, lockout, lockout, racked(), racked(), racked()]) {
      time += .125;
      coach.push(frame(time, pose));
    }
  }
  assert.equal(coach.report().count, 3);
  // 횟수만 세는 운동이므로 깊이를 저장하지 않습니다.
  assert.ok(coach.report().events.every(event => event.depth === undefined));
});

test('overhead press does not start or count a curl that never goes overhead', () => {
  const coach = createLiveCoach(exercises.press);
  let time = 0;
  for (let rep = 0; rep < 3; rep += 1) {
    for (const pose of [hanging, hanging, hanging, hanging, racked(), racked(), racked(), racked()]) {
      time += .125;
      coach.push(frame(time, pose));
    }
  }
  assert.equal(coach.read().count, 0);
});

test('overhead press accepts a rack where the bar hides the wrist and keeps a press through a short glitch', () => {
  const coach = createLiveCoach(exercises.press);
  let time = 0;
  // 손목과 팔꿈치의 확신이 0.6이어도 받친 자세로 봅니다.
  for (; time <= 1; time += .125) coach.push(frame(time, racked(.6)));
  assert.equal(coach.read().phase, 'active');
  const lost = { time: 0, angle: null, position: null, reason: 'torso_flipped' };
  for (const pose of [lockout, null, null, null, null, lockout, racked(), racked(), racked()]) {
    time += .125;
    coach.push(pose ? frame(time, pose) : { ...lost, time });
  }
  assert.equal(coach.report().count, 1);
});

test('press starts after a brief stable rack and counts the first lift', () => {
  const coach = createLiveCoach(exercises.press);
  coach.push(frame(0, racked()));
  assert.equal(coach.push(frame(.125, racked())).phase, 'positioning');
  assert.equal(coach.push(frame(.25, racked())).phase, 'active');
  coach.push(frame(.5, lockout));
  coach.push(frame(.75, lockout));
  assert.equal(coach.push(frame(1, racked())).count, 1);
});

test('영상 프레스는 안정된 준비 뒤 짧은 손목 가림만 이어 셉니다', () => {
  const start = [0, .125, .25].map(time => frame(time, racked()));
  const peak = frame(.625, lockout);
  const hidden = frame(.75, racked(0));
  const finish = frame(1, racked());
  const count = frames => summarize(frames, exercises.press).repetitions.length;
  assert.equal(count([...start, peak, hidden, finish]), 1);
  assert.equal(count([start[0], peak, finish]), 0);
  assert.equal(count([...start, peak, hidden, frame(1.5, racked())]), 0);
});

test('프레스는 두 사람이 보이는 동안 보류하고 골반 위치가 같을 때만 잇습니다', () => {
  const rule = exercises.press;
  const gap = frameFromCandidates([lockout, racked()], width, height, .75, rule);
  assert.equal(gap.angle, null);
  const frames = [0, .125, .25].map(time => frame(time, racked()));
  frames.push(frame(.625, lockout), gap);
  const finish = pose => summarize([...frames, frame(1, pose)], rule).repetitions.length;
  assert.equal(finish(racked()), 1);
  const moved = racked().map(point => ({ ...point, y: point.y + .15 }));
  assert.equal(finish(moved), 0);
});
