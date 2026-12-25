// 벤치프레스 세트의 시작과 끝을 확인합니다. 바를 든 채 기다리게 하거나, 거치대에 거는 동작을 반복으로 보면 안 됩니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createWorkoutSession } from '../src/workout/session.ts';

// currentDepth는 바를 내린 정도입니다. 값을 바꿔 가며 집계기를 흉내 냅니다.
function start(targetReps = 1) {
  const coach = { count: 0, currentDepth: 0 };
  const state = () => ({ phase: 'active', reacquiring: false, held: 0, ...coach });
  const session = createWorkoutSession({
    plan: { exercise: 'bench', loadKg: 20, targetReps, targetSets: 1, restSeconds: 0 }, equipment: '바벨',
    createCoach: () => ({ push: state, report: () => ({ count: coach.count, events: [] }) }),
  });
  session.cameraReady();
  session.pushFrame({}, 0);
  return { coach, session, phase: () => session.snapshot().phase };
}

test('팔을 펴면 카운트다운 없이 바로 세기 시작한다', () => {
  assert.equal(start().phase(), 'active');
});

test('목표를 채운 뒤 바를 거치대로 옮기는 중이면 끝내고, 한 번 더 내리는 중이면 기다린다', () => {
  for (const [currentDepth, expected] of [[.15, 'finished'], [.5, 'active']]) {
    const { coach, session, phase } = start();
    Object.assign(coach, { count: 1, currentDepth });
    session.pushFrame({}, 5);
    session.tick(6.9);
    assert.equal(phase(), 'active');
    session.tick(7);
    assert.equal(phase(), expected);
  }
});
