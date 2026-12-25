// 데드리프트는 목표를 채운 뒤 바벨을 내려놓고 일어서는 동작을 세지 않는지 확인합니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createWorkoutSession } from '../src/workout/session.ts';

// 목표 1회를 채운 뒤 계속 숙이고 있는 상태를 돌려주는 가짜 집계기입니다.
function finishTime(exercise) {
  let count = 0;
  const state = () => ({ phase: 'active', reacquiring: false, count, held: 0, currentDepth: count ? .4 : 0 });
  const session = createWorkoutSession({
    plan: { exercise, loadKg: 20, targetReps: 1, targetSets: 1, restSeconds: 0 }, equipment: '바벨',
    createCoach: () => ({ push: state, report: () => ({ count, events: [] }) }),
  });
  session.cameraReady();
  session.pushFrame({}, 0);
  session.tick(3);
  count = 1;
  session.pushFrame({}, 4);
  for (let now = 4; now < 30; now += .5) {
    session.tick(now);
    if (session.snapshot().phase === 'finished') return now - 4;
  }
  return null;
}

test('데드리프트는 목표를 채우고 2초 뒤에, 스쿼트는 앉아 있으면 더 기다렸다가 끝낸다', () => {
  assert.equal(finishTime('deadlift'), 2);
  assert.equal(finishTime('squat'), 10);
});
