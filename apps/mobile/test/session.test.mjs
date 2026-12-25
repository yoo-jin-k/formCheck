// 운동 진행 상태를 실제 반복 판정 코드와 함께 확인합니다. 카메라 대신 만든 프레임을 넣습니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createLiveCoach, depthTolerance as coachTolerance } from '../../../src/live-coach.js';
import { createWorkoutSession } from '../src/workout/session.ts';
import { depthTolerance, describeDepth, summarizeSet, workoutTip } from '../src/workout/setSummary.ts';

const step = 0.125;

// 시간을 앞으로 흘리며 프레임을 넣습니다. 프레임 시각과 현재 시각은 일부러 다른 기준을 씁니다.
function setup(plan = {}) {
  const session = createWorkoutSession({
    plan: { loadKg: 60, targetReps: 2, targetSets: 2, restSeconds: 30, ...plan }, equipment: '바벨', createCoach: createLiveCoach,
  });
  let now = 1000;
  const push = (hipY, angle) => {
    now += step;
    const frame = hipY === null
      ? { time: now - 900, angle: null, reason: 'no_person' }
      : { time: now - 900, angle, position: { hipY, span: 0.75, angle, depthValue: -0.1, torsoLean: 20 } };
    session.pushFrame(frame, now);
    session.tick(now);
  };
  const repeat = (seconds, hipY, angle) => { for (let t = 0; t < seconds; t += step) push(hipY, angle); };
  return {
    session,
    stand: seconds => repeat(seconds, 0.36, 170),
    sit: seconds => repeat(seconds, 0.54, 90),
    vanish: seconds => repeat(seconds, null),
    // 무거운 무게처럼 천천히 하는 반복입니다(약 4초).
    slowSquat: () => { repeat(1, 0.45, 125); repeat(1.5, 0.54, 90); repeat(1, 0.45, 125); repeat(0.25, 0.36, 170); },
    squat: (bottom = 0.54) => { repeat(0.25, 0.45, 125); repeat(0.5, bottom, 90); repeat(0.25, 0.45, 125); repeat(0.25, 0.36, 170); },
    wait: seconds => { now += seconds; session.tick(now); },
    now: () => now,
    view: () => session.snapshot(),
  };
}

function start(plan) {
  const run = setup(plan);
  run.session.cameraReady();
  run.stand(1);
  assert.equal(run.view().phase, 'countdown');
  run.stand(3.5);
  assert.equal(run.view().phase, 'active');
  return run;
}

test('카메라가 준비되기 전에는 프레임을 세지 않는다', () => {
  const run = setup();
  run.stand(2);
  assert.equal(run.view().phase, 'loading');
});

test('카운트다운 중에 움직인 반복은 세지 않는다', () => {
  const run = setup();
  run.session.cameraReady();
  run.stand(1);
  run.squat();
  run.stand(3);
  assert.equal(run.view().phase, 'active');
  assert.equal(run.view().coach.count, 0);
});

test('목표를 채우면 잠시 뒤 휴식으로 가고, 휴식이 끝나면 다음 세트를 준비한다', () => {
  const run = start();
  run.squat();
  run.squat();
  assert.equal(run.view().phase, 'active', '목표 직후에는 바로 끝내지 않는다');
  run.stand(2.2);
  const resting = run.view();
  assert.equal(resting.phase, 'resting');
  assert.equal(resting.setNumber, 1);
  assert.equal(resting.results[0].count, 2);
  assert.equal(resting.results[0].loadKg, 60);
  run.session.adjustRest(15, run.now());
  assert.ok(run.view().restLeft > 40);
  run.wait(50);
  assert.equal(run.view().phase, 'positioning');
  assert.equal(run.view().setNumber, 2);
  assert.equal(run.view().coach, null);
});

test('목표를 넘겨 계속하면 추가 반복도 센다', () => {
  const run = start({ targetSets: 1 });
  run.squat();
  run.squat();
  run.squat();
  run.stand(2.2);
  assert.equal(run.view().phase, 'finished');
  assert.equal(run.view().results[0].count, 3);
});

test('목표 뒤에 천천히 하는 추가 반복도 끝까지 기다려 센다', () => {
  const run = start({ targetSets: 1 });
  run.squat();
  run.squat();
  run.stand(1);
  run.slowSquat();
  assert.equal(run.view().phase, 'active');
  run.stand(2.2);
  assert.equal(run.view().phase, 'finished');
  assert.equal(run.view().results[0].count, 3);
});

test('목표 뒤에 몸을 숙인 채 있으면 무한정 기다리지 않는다', () => {
  const run = start({ targetSets: 1 });
  run.squat();
  run.squat();
  for (let i = 0; i < 11; i += 1) run.sit(1);
  assert.equal(run.view().phase, 'finished');
  assert.equal(run.view().results[0].count, 2);
});

test('목표를 채운 직후 일시정지했다가 이어 해도 세트가 자동으로 끝난다', () => {
  const run = start({ targetSets: 1 });
  run.squat();
  run.squat();
  run.session.pause();
  run.wait(5);
  run.session.resume();
  run.stand(1);
  run.stand(3.2);
  assert.equal(run.view().phase, 'active');
  run.stand(2.2);
  assert.equal(run.view().phase, 'finished');
  assert.equal(run.view().results[0].count, 2);
});

test('이어 하기 카운트다운 중에 움직인 반복도 세지 않는다', () => {
  const run = start({ targetReps: 5 });
  run.squat();
  run.session.pause();
  run.wait(5);
  run.session.resume();
  run.stand(1);
  assert.equal(run.view().phase, 'countdown');
  run.squat();
  run.stand(3);
  assert.equal(run.view().phase, 'active');
  assert.equal(run.view().coach.count, 1);
  run.squat();
  assert.equal(run.view().coach.count, 2);
  run.session.endSet(run.now());
  assert.equal(run.view().results[0].events.filter(event => event.kind === '완료 반복').length, 2);
});

test('도중에 끝내면 하던 세트의 반복도 남긴다', () => {
  const run = start({ targetReps: 5, targetSets: 3 });
  run.squat();
  run.session.endSet(run.now());
  run.session.finish();
  assert.equal(run.view().results.length, 1, '휴식 중에 끝내면 같은 세트를 두 번 넣지 않는다');

  const second = start({ targetReps: 5, targetSets: 3 });
  second.squat();
  second.session.pause();
  assert.equal(second.view().hasProgress, true);
  second.session.finish();
  assert.equal(second.view().phase, 'finished');
  assert.deepEqual(second.view().results.map(set => set.count), [1]);
});

test('일시정지 뒤에는 다시 자세를 잡고 센 횟수를 이어 간다', () => {
  const run = start({ targetReps: 5 });
  run.squat();
  run.session.pause();
  run.squat();
  assert.equal(run.view().coach.count, 1);
  run.wait(20);
  run.session.resume();
  assert.equal(run.view().phase, 'positioning');
  run.stand(1);
  assert.equal(run.view().phase, 'countdown');
  run.stand(3.5);
  run.squat();
  assert.equal(run.view().coach.count, 2);
});

test('다시 세기는 센 횟수를 지운다', () => {
  const run = start({ targetReps: 5 });
  run.squat();
  run.session.pause();
  run.session.restartSet();
  assert.equal(run.view().phase, 'positioning');
  assert.equal(run.view().coach, null);
  assert.equal(run.view().results.length, 0);
});

test('몸이 보이지 않으면 보류하고 10초 뒤 위치 안내, 60초 뒤 일시정지한다', () => {
  const run = start();
  run.vanish(1);
  assert.equal(run.view().phase, 'holding');
  assert.equal(run.view().longHold, false);
  run.vanish(10);
  assert.equal(run.view().longHold, true);
  run.vanish(50);
  assert.equal(run.view().phase, 'paused');
});

test('보류에서 돌아오면 이어서 센다', () => {
  const run = start({ targetReps: 5 });
  run.squat();
  run.vanish(1);
  run.stand(1);
  assert.equal(run.view().phase, 'active');
  run.squat();
  assert.equal(run.view().coach.count, 2);
});

test('인식하지 못한 세트는 빈 값으로 남고 직접 입력할 수 있다', () => {
  const run = setup();
  run.session.cameraReady();
  run.vanish(1);
  run.session.pause();
  run.session.endSet(run.now());
  assert.equal(run.view().needsManualCount, true);
  assert.equal(run.view().results[0].count, null);
  run.wait(100);
  assert.equal(run.view().phase, 'resting', '입력을 기다리는 동안 다음 세트로 넘어가지 않는다');
  run.session.submitManualCount(6);
  assert.deepEqual([run.view().results[0].count, run.view().results[0].manual], [6, true]);
  run.wait(1);
  assert.equal(run.view().phase, 'positioning');
});

test('운동 중 몸을 놓쳐 한 번도 세지 못한 세트도 직접 입력을 묻는다', () => {
  const run = start();
  run.vanish(3);
  run.session.endSet(run.now());
  assert.equal(run.view().results[0].count, null);
  assert.equal(run.view().needsManualCount, true);
});

test('마친 세트가 있으면 계획을 다 채우지 않아도 끝낼 수 있다', () => {
  const run = start({ targetSets: 3 });
  run.session.finish();
  assert.equal(run.view().phase, 'active', '마친 세트가 없으면 끝내지 않는다');
  run.squat();
  run.squat();
  run.stand(2.2);
  run.session.finish();
  assert.equal(run.view().phase, 'finished');
  assert.equal(run.view().results.length, 1);
});

test('세트 요약은 첫 반복보다 얕은 반복을 찾는다', () => {
  const run = start({ targetSets: 1, targetReps: 3 });
  run.squat();
  run.squat(0.47);
  run.squat();
  run.stand(2.2);
  const [set] = run.view().results;
  const summary = summarizeSet(set);
  assert.equal(summary.repetitions.length, 3);
  assert.equal(summary.keptDepth, 2);
  assert.match(describeDepth(summary), /^2회차가/);
  assert.equal(summary.leanChange, 0);
  assert.match(workoutTip([set]).title, /1세트/);
});

test('세트 요약과 실시간 안내는 같은 깊이 허용 범위를 쓴다', () => {
  assert.equal(depthTolerance, coachTolerance);
});
