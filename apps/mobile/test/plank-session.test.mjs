// 플랭크 세트의 시작과 끝을 확인합니다. 반복 수 대신 버틴 시간(초)을 count로 받습니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import './core-alias.mjs';

const { createWorkoutSession } = await import('../src/workout/session.ts');
const { countUnit, formatCount, isHoldExerciseName } = await import('../src/workout/exerciseInfo.ts');
const { defaultTarget, fitTarget, targetLimits } = await import('../src/workout/plan.ts');

// count는 버틴 초, brokenFor는 자세가 무너진 채 이어진 초입니다. 값을 바꿔 가며 판정기를 흉내 냅니다.
function start(targetReps = 30) {
  const coach = { count: 0, currentDepth: 0, brokenFor: 0 };
  const state = () => ({ phase: 'active', reacquiring: false, held: 0, hold: true, ...coach });
  const session = createWorkoutSession({
    plan: { exercise: 'plank', loadKg: 0, targetReps, targetSets: 1, restSeconds: 0 }, equipment: '맨몸',
    createCoach: () => ({ push: state, report: () => ({ count: coach.count, events: [] }) }),
  });
  session.cameraReady();
  session.pushFrame({}, 0);
  session.tick(3);
  return { coach, session, phase: () => session.snapshot().phase };
}

test('플랭크는 목표 시간을 채우면 잠시 뒤 세트를 끝낸다', () => {
  const { coach, session, phase } = start(30);
  assert.equal(phase(), 'active');
  coach.count = 30;
  session.pushFrame({}, 33);
  session.tick(34.9);
  assert.equal(phase(), 'active');
  session.tick(35);
  assert.equal(phase(), 'finished');
  assert.equal(session.snapshot().results[0].count, 30);
});

test('플랭크는 자세가 5초 넘게 무너지면 쉬려고 내려온 것으로 보고 세트를 끝낸다', () => {
  const { coach, session, phase } = start(60);
  Object.assign(coach, { count: 12, brokenFor: 4.9 });
  session.pushFrame({}, 20);
  session.tick(20);
  assert.equal(phase(), 'active');
  coach.brokenFor = 5;
  session.pushFrame({}, 21);
  session.tick(21);
  assert.equal(phase(), 'finished');
  assert.equal(session.snapshot().results[0].count, 12);
});

test('플랭크는 시간을 초로 쓰고 목표 시간은 10~100초 안에서 고른다', () => {
  assert.deepEqual([countUnit('plank'), countUnit('squat'), countUnit(undefined), countUnit('없는 종목')], ['초', '회', '회', '회']);
  assert.equal(formatCount('plank', 45), '45초');
  assert.equal(isHoldExerciseName('플랭크'), true);
  assert.equal(isHoldExerciseName('푸시업'), false);
  assert.deepEqual(targetLimits('plank'), { min: 10, max: 100, step: 5 });
  assert.equal(defaultTarget('plank'), 30);
  assert.equal(defaultTarget('press'), 8);
  // 다른 범위로 저장된 값은 범위 안으로 맞춥니다.
  assert.deepEqual([8, 33, 200].map(value => fitTarget('plank', value)), [10, 35, 100]);
  assert.equal(fitTarget('squat', 8), 8);
});
