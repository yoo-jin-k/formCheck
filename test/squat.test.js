import assert from 'node:assert/strict';
import test from 'node:test';
import { kneeAngle, squatPosition, summarize, torsoLean } from '../src/squat.js';

const point = (x, y, visibility = 1) => ({ x, y, visibility });
const frame = (time, hipY, angle = 140, reason = null) => ({
  time, angle, reason, position: hipY === null ? null : { hipY, span: 0.5 },
});

test('non-square video uses pixel geometry and ignores low-visibility points', () => {
  const pose = [];
  pose[23] = point(0.25, 0.25);
  pose[25] = point(0.5, 0.5);
  pose[27] = point(0.75, 0.25);
  assert.ok(Math.abs(kneeAngle(pose, 800, 400) - 126.86989765) < 0.0001);
  pose[27].visibility = 0.64;
  assert.equal(kneeAngle(pose, 800, 400), null);
});

test('uses the visible side when the other shoulder is obscured', () => {
  const pose = [];
  pose[11] = point(.5, .2);
  pose[23] = point(.5, .4);
  pose[27] = point(.5, .7);
  pose[12] = point(.6, .2, .2);
  pose[24] = point(.6, .6);
  pose[28] = point(.6, .8);
  const result = squatPosition(pose);
  assert.equal(result.hipY, .4);
  assert.ok(Math.abs(result.span - .5) < 1e-8);
});

test('counts descent and return even when projected angles never cross the old boundaries', () => {
  const result = summarize([
    frame(0, .4, 150), frame(.25, .434, 144), frame(.5, .48, 127),
    frame(.625, .46, 125), frame(.75, .405, 149),
  ]);
  const [rep] = result.repetitions;
  assert.deepEqual({ ...rep, depth: undefined }, { start: 0, end: .75, minimum: 125, bottom: .5, depth: undefined });
  // 깊이는 기준 자세(.4)에서 최저점(.48)까지의 이동을 어깨에서 발목까지 길이로 나눈 값입니다.
  assert.ok(Math.abs(rep.depth - .08 / frame(0, .4, 150).position.span) < 1e-9);
});

test('does not count incomplete, too fast, or very small movements', () => {
  const cases = [
    [frame(0, .4), frame(.5, .49)],
    [frame(0, .4), frame(.1, .49), frame(.2, .4)],
    [frame(0, .4), frame(.5, .44), frame(1, .4)],
    [frame(0, .49), frame(.5, .4)],
  ];
  cases.forEach(frames => assert.equal(summarize(frames).repetitions.length, 0));
});

test('losing required points breaks the repetition and records the gap', () => {
  const result = summarize([
    frame(0, .4), frame(.25, .49),
    frame(.5, null, null, 'joints_hidden'), frame(.75, null, null, 'joints_hidden'),
    frame(1, null, null, 'no_person'), frame(1.25, .4),
  ]);
  assert.deepEqual(result.repetitions, []);
  assert.deepEqual(result.excluded, [
    { start: .5, end: .75, reason: 'joints_hidden' },
    { start: 1, end: 1, reason: 'no_person' },
  ]);
});

test('torso lean is measured from vertical in pixel space', () => {
  // 어깨가 엉덩이 바로 위면 0도, 가로와 세로 픽셀 이동이 같으면 45도입니다.
  assert.equal(torsoLean({ x: .5, y: .2 }, { x: .5, y: .6 }, 100, 100), 0);
  assert.ok(Math.abs(torsoLean({ x: .6, y: .5 }, { x: .5, y: .6 }, 100, 100) - 45) < 1e-9);
  // 영상 비율이 다르면 정규화 좌표가 같아도 픽셀 기준 각도가 달라집니다.
  assert.ok(Math.abs(torsoLean({ x: .55, y: .5 }, { x: .5, y: .6 }, 200, 100) - 45) < 1e-9);
  assert.equal(torsoLean({ x: .5, y: .5 }, { x: .5, y: .5 }, 100, 100), null);
});

test('a completed repetition keeps the torso lean of its deepest frame', () => {
  const lean = (time, hipY, torso) => ({ ...frame(time, hipY), position: { hipY, span: .5, torsoLean: torso } });
  const [rep] = summarize([lean(0, .4, 5), lean(.25, .46, 20), lean(.5, .5, 35), lean(.75, .48, 40), lean(1, .4, 5)])
    .repetitions;
  assert.equal(rep.torsoLean, 35);
});
