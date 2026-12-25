import assert from 'node:assert/strict';
import test from 'node:test';

import './core-alias.mjs';

const { positioningChecks } = await import('../src/workout/positioning.ts');
const { measuredAngle } = await import('../src/pose/frame.ts');

// 옆으로 선 사람의 관절입니다. 확인 항목에 쓰는 코, 어깨, 골반만 채웁니다.
function sideFrame(noseY) {
  const joint = (x, y) => ({ x, y, z: 0, visibility: 1 });
  const pose = [];
  pose[0] = joint(.52, noseY);
  pose[11] = joint(.5, .3);
  pose[12] = joint(.52, .3);
  pose[23] = joint(.5, .5);
  pose[24] = joint(.51, .5);
  return { time: 0, angle: 170, pose, reason: null };
}

const body = frame => positioningChecks(frame, 9 / 16).find(check => check.key === 'body');

test('a cropped head asks for room above while the side view still passes', () => {
  const checks = positioningChecks(sideFrame(.01), 9 / 16);
  assert.equal(checks[0].passed, false);
  assert.match(checks[0].label, /머리 위/);
  assert.equal(checks.find(check => check.key === 'side').passed, true);
});

test('a visible head passes and a missing person keeps the full body guide', () => {
  assert.equal(body(sideFrame(.15)).passed, true);
  assert.equal(body({ time: 0, angle: null, reason: 'no_person' }).label, '몸 전체가 보이게 서 주세요');
});

test('every hold reason has a guide and an unknown reason asks the user to stand still', async () => {
  const { holdGuide } = await import('../src/workout/holdGuide.ts');
  assert.equal(holdGuide('no_person', false).title, '카메라 앞으로 돌아와 주세요');
  assert.match(holdGuide('multiple_people', false).description, /카메라에 가까이/);
  assert.equal(holdGuide(null, false).title, '잠시 똑바로 서 주세요');
  assert.match(holdGuide('no_person', true).title, /카메라 위치/);
});

test('벤치프레스는 누운 몸, 보이는 팔, 편 팔을 차례로 확인하고 안내도 누운 자세에 맞춘다', async () => {
  const { lyingChecks } = await import('../src/workout/positioning.ts');
  const { holdGuide } = await import('../src/workout/holdGuide.ts');
  const passed = frame => lyingChecks(frame).map(check => check.passed);
  assert.deepEqual(passed(null), [false, false, false]);
  assert.deepEqual(passed({ time: 0, angle: null, reason: 'not_lying' }), [false, false, false]);
  assert.deepEqual(passed({ time: 0, angle: null, reason: 'arm_hidden' }), [true, false, false]);
  assert.deepEqual(passed({ time: 0, angle: 90, reason: null }), [true, true, false]);
  assert.deepEqual(passed({ time: 0, angle: 170, reason: null }), [true, true, true]);
  assert.match(holdGuide('arm_hidden', false, 'lying').description, /발 쪽/);
  for (const isLong of [true, false]) assert.doesNotMatch(Object.values(holdGuide(null, isLong, 'lying')).join(), /서 주세요|발끝/);
});

test('다리 위치를 짐작한 프레임은 몸 전체가 보인 것으로 치지 않는다', () => {
  const frame = { ...sideFrame(.15), position: { legEstimated: true } };
  assert.equal(body(frame).passed, false);
  assert.equal(measuredAngle(frame), null);
  assert.equal(measuredAngle(sideFrame(.15)), 170);
});
