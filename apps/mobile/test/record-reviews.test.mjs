// 실시간 운동 중 녹화한 영상에서 반복과 판정을 멈춘 구간을 영상 시각으로 맞추는 과정을 확인합니다.
// 판정 시각은 세트의 첫 프레임부터 세고, 영상은 녹화를 시작한 프레임부터 셉니다. 둘 다 카메라 시계를 씁니다.
import './core-alias.mjs';

import assert from 'node:assert/strict';
import test from 'node:test';

import { createLiveCoach } from '../../../src/live-coach.js';

const { createWorkoutSession } = await import('../src/workout/session.ts');
const { reviewRecording } = await import('../src/workout/videoReview.ts');
const { reviewableVideos } = await import('../src/workout/recordReviews.ts');

const step = 0.125;

// session.test.mjs와 같은 방식으로 카메라 대신 만든 프레임을 넣습니다. 카메라 시각은 now - 900입니다.
function workout() {
  const session = createWorkoutSession({
    plan: { loadKg: 60, targetReps: 2, targetSets: 1, restSeconds: 30 }, equipment: '바벨', createCoach: createLiveCoach,
  });
  let now = 1000;
  const push = (hipY, angle) => {
    now += step;
    session.pushFrame({ time: now - 900, angle, position: { hipY, span: 0.75, angle, depthValue: -0.1, torsoLean: 20 } }, now);
    session.tick(now);
  };
  const repeat = (seconds, hipY, angle) => { for (let t = 0; t < seconds; t += step) push(hipY, angle); };
  const squat = bottom => { repeat(0.25, 0.45, 125); repeat(0.5, bottom, 90); repeat(0.25, 0.45, 125); repeat(0.25, 0.36, 170); };
  session.cameraReady();
  repeat(4.5, 0.36, 170);
  squat(0.54);
  squat(0.47);
  repeat(4, 0.36, 170);
  return session.snapshot();
}

test('세트마다 판정을 시작한 카메라 시각을 남긴다', () => {
  const state = workout();
  assert.equal(state.phase, 'finished');
  // 카메라가 준비된 뒤 처음 받은 프레임입니다(1000.125 - 900).
  assert.ok(Math.abs(state.origins[1] - 100.125) < 1e-9);
});

test('녹화를 판정보다 늦게 시작하면 그만큼 앞당긴 영상 시각이 된다', () => {
  const state = workout();
  const set = state.results[0];
  const origin = state.origins[1];
  // 카운트다운 뒤부터 녹화했다고 보고, 영상 첫 프레임은 판정 시작 2초 뒤입니다.
  const offset = (origin + 2) - origin;
  const review = reviewRecording(set, offset, 30);
  const reps = set.events.filter(event => event.kind === '완료 반복');
  assert.equal(review.repetitions.length, reps.length);
  assert.ok(Math.abs(review.repetitions[0].start - (reps[0].start - 2)) < 1e-9);
  assert.ok(review.repetitions[0].clip.start >= 0);
});

test('영상 밖의 반복은 빼고 번호는 세트 기준을 유지한다', () => {
  const set = {
    count: 3, equipment: '바벨',
    events: [
      { kind: '완료 반복', start: 1, end: 2, angle: 80, message: '' },
      { kind: '완료 반복', start: 10, end: 11, angle: 82, message: '' },
      { kind: '완료 반복', start: 20, end: 21, angle: 84, message: '' },
    ],
  };
  // 세트를 멈췄다 이어 찍은 두 번째 영상: 판정 시각 9초부터 5초 길이입니다.
  const review = reviewRecording(set, 9, 5);
  assert.deepEqual(review.repetitions.map(item => item.number), [2]);
  assert.equal(review.repetitions[0].start, 1);
});

test('구간을 아는 영상만 고르고, 예전 영상은 재생만 하게 뺀다', () => {
  const set = { count: 1, equipment: '바벨', events: [{ kind: '완료 반복', start: 3, end: 4, angle: 80, message: '' }] };
  const video = (name, extra) => ({ name, set: 1, seconds: 10, bytes: 1, path: `/x/${name}`, offset: 1, width: 0, height: 0, ...extra });
  const list = reviewableVideos([set], [
    video('set-01-001.mov'),
    video('set-01-002.mov', { offset: null }),
    video('set-02-003.mov', { set: 2 }),
  ], null);
  assert.equal(list.length, 1);
  assert.equal(list[0].title, '1세트 영상 1');
  assert.deepEqual(list[0].size, { width: 720, height: 1280 });
  assert.equal(list[0].review.repetitions[0].start, 2);
});
